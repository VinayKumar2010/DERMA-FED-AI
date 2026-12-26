"""
Explainable AI (XAI) Engine - Grad-CAM Visual Heatmap Generation.
Provides interpretable spatial attention maps highlighting skin lesion regions influencing predictions.
Research prototype only. Not intended for clinical diagnosis.
"""

from __future__ import annotations

from PIL import Image

from utils.preprocessing import denormalize_tensor
from utils.constants import CLASS_NAMES, FULL_CLASS_NAMES

GRADCAM_TARGET_LAYER_NAME = "backbone.final_conv (MobileViT-XS)"


def compute_canonical_prototype_metrics(distances, pred_class_idx=None):
    """
    Single canonical source of truth for non-parametric 320-D prototype distance metrics.
    Uses canonical HAM10000 index ordering (`utils.constants.CLASS_NAMES`):
      0=MEL, 1=NV, 2=BCC, 3=AKIEC, 4=BKL, 5=DF, 6=VASC.

    Computes:
      - Nearest Prototype Distance (d_min)
      - Separation Margin (d_2 - d_1)
      - Relative Prototype Proximity: non-probabilistic ratio (1 - d_min / d_max) * 100
      - Ascending distance rankings across all 7 HAM10000 classes
    """
    import numpy as np

    dists_arr = np.asarray(distances, dtype=np.float64)
    if dists_arr.ndim != 1 or len(dists_arr) != len(CLASS_NAMES):
        raise ValueError(
            f"Expected {len(CLASS_NAMES)} prototype distances in canonical order, got shape {dists_arr.shape}."
        )

    sorted_idxs = [int(i) for i in np.argsort(dists_arr)]
    top1_idx = sorted_idxs[0]
    resolved_idx = top1_idx if pred_class_idx is None else int(pred_class_idx)
    if not (0 <= resolved_idx < len(CLASS_NAMES)):
        raise ValueError(f"pred_class_idx {resolved_idx} out of bounds for {len(CLASS_NAMES)} classes.")

    pred_code = CLASS_NAMES[resolved_idx]
    pred_full = FULL_CLASS_NAMES.get(pred_code, pred_code)
    pred_dist = float(dists_arr[resolved_idx])

    d_min = float(dists_arr[top1_idx])
    d_second = float(dists_arr[sorted_idxs[1]]) if len(sorted_idxs) > 1 else d_min
    d_max = float(np.max(dists_arr))

    separation_margin = float(max(0.0, d_second - d_min))
    denom = d_max if d_max > 0.0 else 1.0
    relative_proximity = float(max(0.0, (1.0 - (pred_dist / (denom + 1e-8))) * 100.0))

    rankings = []
    for rank, idx in enumerate(sorted_idxs, 1):
        code = CLASS_NAMES[idx]
        rankings.append({
            "rank": rank,
            "class_idx": idx,
            "code": code,
            "full_name": FULL_CLASS_NAMES.get(code, code),
            "distance": float(dists_arr[idx]),
        })

    return {
        "pred_class_idx": resolved_idx,
        "pred_code": pred_code,
        "pred_full": pred_full,
        "pred_dist": pred_dist,
        "distances": [float(d) for d in dists_arr],
        "sorted_idxs": sorted_idxs,
        "rankings": rankings,
        "relative_proximity": relative_proximity,
        "separation_margin": separation_margin,
        "target_layer": GRADCAM_TARGET_LAYER_NAME,
    }

def extract_feature(model, image_tensor):
    """
    Extracts 320-dimensional feature embedding z from frozen MobileViT backbone.
    
    Args:
        model: MobileViT PyTorch model instance
        image_tensor: Tensor of shape [1, 3, 224, 224]
        
    Returns:
        torch.Tensor of shape [1, 320]
    """
    import torch

    device = next(model.parameters()).device
    image_tensor = image_tensor.to(device)
    model.eval()
    with torch.no_grad():
        _, features = model(image_tensor, return_features=True)
    return features


def predict_with_federated_prototypes(model, image_tensor, prototypes_tensor):
    """
    Executes Phase 35/Phase 47 Non-Parametric Federated Nearest-Centroid prototype inference.
    
    Args:
        model: MobileViT backbone
        image_tensor: [1, 3, 224, 224]
        prototypes_tensor: [7, 320] global centroids tensor
        
    Returns:
        tuple: (pred_class_idx: int, distances: np.ndarray [7], sorted_indices: list)
    """
    import numpy as np
    import torch
    import torch.nn.functional as F

    features = extract_feature(model, image_tensor)
    device = features.device
    prototypes_tensor = prototypes_tensor.to(device)
    
    # L2-normalize features and prototypes to unit sphere for metric consistency
    feat_norm = F.normalize(features, p=2, dim=1)
    proto_norm = F.normalize(prototypes_tensor, p=2, dim=1)
    
    # Compute Euclidean distance: d_c = ||z - p_c||_2
    dists = torch.cdist(feat_norm, proto_norm).squeeze(0).cpu().numpy()
    pred_class_idx = int(np.argmin(dists))
    sorted_indices = list(np.argsort(dists))
    
    return pred_class_idx, dists, sorted_indices

def generate_gradcam(model, image_tensor, prototypes_tensor, pred_class_idx=None, orig_pil=None):
    r"""
    Generates Prototype-based Grad-CAM heatmap on MobileViT spatial feature maps.
    Target Score: S_{\hat{c}}(x) = - ||z(x) - p_{\hat{c}}||_2

    When `orig_pil` is provided (recommended for UI/PDF rendering), inference and gradient
    backpropagation still execute on the exact reflection-padded square tensor to preserve
    model accuracy, while the resulting spatial CAM is cropped back out of the reflection-pad
    region and blended with the clean, un-mirrored original RGB image at its true aspect ratio.

    Args:
        model: MobileViT model
        image_tensor: [1, 3, 224, 224]
        prototypes_tensor: [7, 320] global class centroids
        pred_class_idx: target class index (optional)
        orig_pil: Optional original unpadded PIL.Image for distortion-free, un-mirrored display

    Returns:
        dict: containing raw_cam, norm_cam, heatmap_rgb, overlay_rgb, pred_class_idx, target_dist,
              target_layer, orig_pil, heatmap_pil, overlay_pil
    """
    import cv2
    import numpy as np
    import torch
    import torch.nn.functional as F

    device = next(model.parameters()).device
    model.eval()
    
    x = image_tensor.clone().detach().to(device)
    if x.ndim == 3:
        x = x.unsqueeze(0)
    x.requires_grad = True
    prototypes_tensor = prototypes_tensor.to(device)

    # Support both Recalibrated MobileViT and legacy MobileViT architecture
    target_layer_name = GRADCAM_TARGET_LAYER_NAME
    if hasattr(model, "backbone") and hasattr(model.backbone, "forward_features"):
        feature_map = model.backbone.forward_features(x)
        feature_map.retain_grad()
        pooled = model.backbone.forward_head(feature_map, pre_logits=True)
        z = model.proj(pooled) if hasattr(model, "proj") else pooled
    elif hasattr(model, "conv_1x1"):
        # Legacy MobileViT
        target_layer_name = "MobileViT.conv_1x1"
        x_stem = model.stem(x)
        x_s1 = model.stage1(x_stem)
        x_s2 = model.stage2(x_s1)
        x_s3 = model.stage3(x_s2)
        x_s4 = model.stage4(x_s3)
        x_s5 = model.stage5(x_s4)
        feature_map = model.conv_1x1(x_s5)
        feature_map.retain_grad()
        pooled = model.pool(feature_map)
        z = torch.flatten(pooled, 1)
    else:
        # Fallback
        _, z = model(x, return_features=True)
        feature_map = z.unsqueeze(-1).unsqueeze(-1)
        feature_map.retain_grad()

    # Normalize embeddings to unit sphere
    z_norm = F.normalize(z, p=2, dim=1)
    proto_norm = F.normalize(prototypes_tensor, p=2, dim=1)
    
    dists = torch.cdist(z_norm, proto_norm) # [1, 7]
    if pred_class_idx is None:
        pred_class_idx = torch.argmin(dists, dim=1).item()
        
    target_dist = dists[0, pred_class_idx].item()
    target_score = - dists[0, pred_class_idx]
    
    model.zero_grad()
    target_score.backward()
    
    grads = feature_map.grad # [1, 384, 7, 7] or [1, 320, 7, 7]
    cam_spatial = None
    if grads is not None:
        weights = torch.mean(grads, dim=(2, 3), keepdim=True)
        cam = torch.sum(weights * feature_map, dim=1, keepdim=True)
        
        # Adaptive Prototype Metric Grad-CAM:
        # Avoid all-zero collapse when dot product produces negative activations.
        pos_ratio = (cam > 0).float().mean().item()
        if pos_ratio > 0.15:
            cam = F.relu(cam)
        else:
            cam = cam - torch.min(cam)
        cam_spatial = cam.detach()

    if orig_pil is not None:
        clean_pil = orig_pil.convert("RGB")
        orig_w, orig_h = clean_pil.size
        disp_scale = min(1.0, 560.0 / float(max(orig_w, orig_h)))
        disp_w = max(1, int(round(orig_w * disp_scale)))
        disp_h = max(1, int(round(orig_h * disp_scale)))

        orig_resized = clean_pil.resize((disp_w, disp_h), Image.Resampling.BILINEAR)
        orig_uint8 = np.array(orig_resized, dtype=np.uint8)

        if cam_spatial is None:
            raw_cam = np.ones((disp_h, disp_w), dtype=np.float32)
            norm_cam = raw_cam
        else:
            max_side = max(orig_w, orig_h)
            pad_left = (max_side - orig_w) // 2
            pad_top = (max_side - orig_h) // 2

            # Upsample to bounded padded square then extract exact unpadded original ROI
            work_side = min(max_side, 800)
            scale_work = work_side / float(max_side)
            x0 = int(round(pad_left * scale_work))
            y0 = int(round(pad_top * scale_work))
            crop_w = max(1, min(work_side - x0, int(round(orig_w * scale_work))))
            crop_h = max(1, min(work_side - y0, int(round(orig_h * scale_work))))

            cam_square = F.interpolate(
                cam_spatial, size=(work_side, work_side), mode="bilinear", align_corners=False
            )
            cam_cropped = cam_square[:, :, y0:y0 + crop_h, x0:x0 + crop_w]
            cam_disp = F.interpolate(
                cam_cropped, size=(disp_h, disp_w), mode="bilinear", align_corners=False
            )
            raw_cam = cam_disp.squeeze().cpu().numpy().astype(np.float32)
            cam_min = float(raw_cam.min())
            cam_max = float(raw_cam.max())
            norm_cam = (raw_cam - cam_min) / (cam_max - cam_min + 1e-8)
    else:
        in_h, in_w = int(x.shape[-2]), int(x.shape[-1])
        if cam_spatial is None:
            raw_cam = np.ones((in_h, in_w), dtype=np.float32)
            norm_cam = raw_cam
        else:
            cam_resized = F.interpolate(cam_spatial, size=(in_h, in_w), mode="bilinear", align_corners=False)
            raw_cam = cam_resized.squeeze().cpu().numpy().astype(np.float32)
            cam_min = float(raw_cam.min())
            cam_max = float(raw_cam.max())
            norm_cam = (raw_cam - cam_min) / (cam_max - cam_min + 1e-8)

        denorm_t = denormalize_tensor(image_tensor.squeeze(0))
        orig_np = denorm_t.permute(1, 2, 0).cpu().numpy()
        orig_uint8 = (orig_np * 255.0).astype(np.uint8)
    
    cam_uint8 = np.clip(norm_cam * 255.0, 0, 255).astype(np.uint8)
    heatmap_bgr = cv2.applyColorMap(cam_uint8, cv2.COLORMAP_JET)
    heatmap_rgb = cv2.cvtColor(heatmap_bgr, cv2.COLOR_BGR2RGB)
    
    overlay_rgb = cv2.addWeighted(orig_uint8, 0.5, heatmap_rgb, 0.5, 0)
    
    return {
        "pred_class_idx": pred_class_idx,
        "target_dist": target_dist,
        "target_score": -target_dist,
        "target_layer": target_layer_name,
        "raw_cam": raw_cam,
        "norm_cam": norm_cam,
        "orig_img_uint8": orig_uint8,
        "heatmap_rgb": heatmap_rgb,
        "overlay_rgb": overlay_rgb,
        "orig_pil": Image.fromarray(orig_uint8),
        "heatmap_pil": Image.fromarray(heatmap_rgb),
        "overlay_pil": Image.fromarray(overlay_rgb)
    }

def create_gradcam_overlay(orig_img_rgb, norm_cam):
    """
    Combines RGB uint8 image and normalized 2D heatmap into a 50% blended overlay.
    """
    import cv2
    import numpy as np

    if orig_img_rgb.dtype != np.uint8:
        orig_uint8 = (orig_img_rgb * 255.0).astype(np.uint8) if orig_img_rgb.max() <= 1.0 else orig_img_rgb.astype(np.uint8)
    else:
        orig_uint8 = orig_img_rgb
        
    cam_uint8 = (norm_cam * 255.0).astype(np.uint8)
    heatmap_bgr = cv2.applyColorMap(cam_uint8, cv2.COLORMAP_JET)
    heatmap_rgb = cv2.cvtColor(heatmap_bgr, cv2.COLOR_BGR2RGB)
    overlay_rgb = cv2.addWeighted(orig_uint8, 0.5, heatmap_rgb, 0.5, 0)
    return orig_uint8, heatmap_rgb, overlay_rgb

class GradCAMExplainer:
    """
    Grad-CAM Explainer supporting both prototype-based and standard Softmax models.
    """
    def __init__(self, model, target_layer=None, prototypes_tensor=None):
        import torch
        from pytorch_grad_cam import GradCAM

        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model = model.to(self.device)
        self.model.eval()
        self.prototypes_tensor = prototypes_tensor

        if target_layer is None:
            target_layer = self._find_target_layer(model)

        self.target_layers = target_layer if isinstance(target_layer, list) else [target_layer]
        try:
            self.cam = GradCAM(model=self.model, target_layers=self.target_layers)
        except Exception:
            self.cam = None

    def _find_target_layer(self, model):
        import torch

        if hasattr(model, "conv_1x1") and hasattr(model.conv_1x1, "conv"):
            return [model.conv_1x1.conv]
        elif hasattr(model, "conv_1x1"):
            return [model.conv_1x1]
        elif hasattr(model, "stage5"):
            return [model.stage5[-1]]
        elif hasattr(model, "vit") and hasattr(model.vit, "encoder"):
            encoder = model.vit.encoder
            if hasattr(encoder, "layers") and len(encoder.layers) > 0:
                last_layer = encoder.layers[-1]
                if hasattr(last_layer, "ln_1"):
                    return [last_layer.ln_1]
                return [last_layer]
            return [model.vit.encoder]
        else:
            last_conv_or_norm = None
            for module in model.modules():
                if isinstance(module, (torch.nn.Conv2d, torch.nn.BatchNorm2d, torch.nn.LayerNorm)):
                    last_conv_or_norm = module
            if last_conv_or_norm is not None:
                return [last_conv_or_norm]
            modules = [m for m in model.modules() if len(list(m.children())) == 0]
            return [modules[-2]] if len(modules) >= 2 else [modules[-1]]

    def explain(self, input_tensor, original_pil_img=None, target_category=None):
        import numpy as np
        import torch
        import torch.nn.functional as F

        input_tensor = input_tensor.to(self.device)
        self.model.eval()

        if self.prototypes_tensor is not None or hasattr(self.model, "conv_1x1"):
            # Use prototype-based Grad-CAM
            if self.prototypes_tensor is None:
                from app.model_loader import load_federated_prototypes
                self.prototypes_tensor, _ = load_federated_prototypes()

            res = generate_gradcam(
                self.model,
                input_tensor,
                self.prototypes_tensor,
                pred_class_idx=target_category,
                orig_pil=original_pil_img,
            )
            _, dists, _ = predict_with_federated_prototypes(self.model, input_tensor, self.prototypes_tensor)
            metrics = compute_canonical_prototype_metrics(dists, pred_class_idx=res["pred_class_idx"])
            pred_class = metrics["pred_code"]
            full_name = metrics["pred_full"]
            dist = metrics["pred_dist"]

            top3_predictions = [
                {
                    "rank": item["rank"],
                    "class": item["code"],
                    "full_name": item["full_name"],
                    "distance": round(float(item["distance"]), 8),
                }
                for item in metrics["rankings"][:3]
            ]

            explanation_text = (
                f"The model predicted '{full_name}' ({pred_class}) with prototype Euclidean distance {dist:.8f}. "
                f"Highlighted regions indicate image areas that contributed to the prototype-based feature representation."
            )

            return {
                "predicted_class": pred_class,
                "full_class_name": full_name,
                "prototype_distance": round(dist, 8),
                "relative_proximity": round(metrics["relative_proximity"], 2),
                "separation_margin": round(metrics["separation_margin"], 8),
                "target_layer": res.get("target_layer", GRADCAM_TARGET_LAYER_NAME),
                "top3": top3_predictions,
                "rankings": metrics["rankings"],
                "heatmap_raw": res["norm_cam"],
                "orig_img": res["orig_pil"],
                "heatmap_img": res["heatmap_pil"],
                "overlay_img": res["overlay_pil"],
                "explanation_text": explanation_text
            }
        else:
            # Fallback to standard ClassifierOutputTarget Grad-CAM for baseline models
            import cv2
            from pytorch_grad_cam.utils.image import show_cam_on_image
            from pytorch_grad_cam.utils.model_targets import ClassifierOutputTarget

            with torch.no_grad():
                logits = self.model(input_tensor)
                probs = F.softmax(logits, dim=1).squeeze(0).cpu().numpy()
            pred_idx = int(np.argmax(probs))
            pred_class = CLASS_NAMES[pred_idx]
            full_name = FULL_CLASS_NAMES.get(pred_class, pred_class)
            confidence = float(probs[pred_idx])

            top3_indices = np.argsort(probs)[::-1][:3]
            top3_predictions = [
                {
                    "rank": rank + 1,
                    "class": CLASS_NAMES[i],
                    "full_name": FULL_CLASS_NAMES.get(CLASS_NAMES[i], CLASS_NAMES[i]),
                    "confidence": round(float(probs[i]), 4),
                    "percentage": round(float(probs[i]) * 100, 2)
                }
                for rank, i in enumerate(top3_indices)
            ]

            target_idx = target_category if target_category is not None else pred_idx
            targets = [ClassifierOutputTarget(target_idx)]
            grayscale_cam = self.cam(input_tensor=input_tensor, targets=targets)[0, :]
            grayscale_cam = np.nan_to_num(grayscale_cam, nan=0.0, posinf=1.0, neginf=0.0)
            grayscale_cam = np.clip(grayscale_cam, 0.0, 1.0)

            in_h, in_w = int(input_tensor.shape[-2]), int(input_tensor.shape[-1])
            if original_pil_img is not None:
                rgb_bg = np.array(original_pil_img.convert("RGB").resize((in_w, in_h)), dtype=np.float32) / 255.0
                orig_size = original_pil_img.size
            else:
                denorm_t = denormalize_tensor(input_tensor.squeeze(0))
                rgb_bg = denorm_t.permute(1, 2, 0).cpu().numpy()
                orig_size = (in_w, in_h)

            heatmap_colored = cv2.applyColorMap(np.uint8(255 * grayscale_cam), cv2.COLORMAP_JET)
            heatmap_colored = cv2.cvtColor(heatmap_colored, cv2.COLOR_BGR2RGB)
            heatmap_pil = Image.fromarray(heatmap_colored).resize(orig_size)

            cam_overlay = show_cam_on_image(rgb_bg, grayscale_cam, use_rgb=True)
            overlay_pil = Image.fromarray(cam_overlay).resize(orig_size)

            explanation_text = (
                f"The model predicted '{full_name}' ({pred_class}). "
                f"Highlighted regions indicate decision-relevant spatial features."
            )

            return {
                "predicted_class": pred_class,
                "full_class_name": full_name,
                "confidence": round(confidence, 4),
                "confidence_percentage": round(confidence * 100, 2),
                "top3": top3_predictions,
                "heatmap_raw": grayscale_cam,
                "heatmap_img": heatmap_pil,
                "overlay_img": overlay_pil,
                "explanation_text": explanation_text
            }

