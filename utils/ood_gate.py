"""
Frozen OOD Dermoscopic Domain Gate (P1.1_skin_sum Strict Enforcement).

Reads frozen Phase 2B checkpoint (`ood_domain_gate_phase2b.pt`) and frozen
Phase 9.5 P1.1 routing policy (`ood_phase95_p11_policy_config.json`) without
modifying B5 Round 11 weights, preprocessing, prototypes, Grad-CAM, or PDF generation.

Environment flags (safe defaults enabled in strict mode):
  DERMA_OOD_GATE_ENABLED = "true" | "false"   (default: "true")
  DERMA_OOD_MODE         = "strict" | "advisory" | "shadow"  (default: "strict")

Zone policy under default `strict` mode:
  - Zone 1 (NON_DERMOSCOPIC_OOD): Hard-rejected before lesion inference (HTTP 422)
  - Zone 2 (CLINICAL_BORDERLINE): Advisory warning with B5 prototype caution (HTTP 200)
  - Zone 3 (DERMOSCOPIC_VALID):   Accepted for B5 closed-set prototype matching (HTTP 200)
  - Missing/corrupt OOD gate artifacts or unsupported mode in strict mode: fail closed (HTTP 503)
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import time

logger = logging.getLogger("derma_fed.ood_gate")
if not logger.handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(logging.Formatter("[%(asctime)s] [%(levelname)s] %(name)s: %(message)s"))
    logger.addHandler(_handler)
    logger.setLevel(logging.INFO)

WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DEFAULT_GATE_CKPT_PATH = os.path.join(
    WORKSPACE_ROOT, "experiments", "phase_b_ood_gate", "phase2b_artifacts", "ood_domain_gate_phase2b.pt"
)
DEFAULT_P1_POLICY_PATH = os.path.join(
    WORKSPACE_ROOT, "experiments", "phase_b_ood_gate", "phase2b_artifacts", "ood_phase95_p11_policy_config.json"
)

EXPECTED_ARTIFACT_SHA256 = {
    "ood_domain_gate_phase2b.pt": "528d9be11b892e080de1c39a8d080c548599bd3a65c0ab517cd7c69ee57ce72a",
    "ood_phase2b1_policy_config.json": "cbb14051730a873ac77c6b970f4137f992b4b7b876e2bb89d5a81d73d916b422",
    "ood_phase95_p11_policy_config.json": "9fc2f8afee3a6e0de0e5ee7668781dfc2be63546b354ba2ac13697855f591e4c",
}

CANONICAL_OOD_CHECKPOINT_SHA256 = EXPECTED_ARTIFACT_SHA256["ood_domain_gate_phase2b.pt"]
CANONICAL_OOD_P11_POLICY_SHA256 = EXPECTED_ARTIFACT_SHA256["ood_phase95_p11_policy_config.json"]

SUPPORTED_MODES = ("shadow", "advisory", "strict")
SUPPORTED_RULES = ("P1.1_skin_sum",)
DOMAIN_CLASSES = ("DERMOSCOPIC_VALID", "CLINICAL_BORDERLINE", "NON_DERMOSCOPIC_OOD")


def _create_domain_gate_head(in_dim=384, hidden_dim=128, num_classes=3, dropout=0.15):
    """Lazily constructs the ~50K-param 3-class MLP domain head without importing torch at startup."""
    import torch.nn as nn

    class DomainGateHead(nn.Module):
        def __init__(self):
            super().__init__()
            self.net = nn.Sequential(
                nn.Linear(in_dim, hidden_dim),
                nn.LayerNorm(hidden_dim),
                nn.GELU(),
                nn.Dropout(dropout),
                nn.Linear(hidden_dim, num_classes),
            )

        def forward(self, x):
            return self.net(x)

    return DomainGateHead()


def _sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def get_ood_runtime_config() -> dict:
    """Reads feature flags from environment dynamically so restarts and test overrides reflect cleanly."""
    enabled_raw = os.environ.get("DERMA_OOD_GATE_ENABLED", "true").strip().lower()
    enabled = enabled_raw in ("1", "true", "yes", "on")
    mode = os.environ.get("DERMA_OOD_MODE", "strict").strip().lower() or "strict"
    ckpt_path = os.environ.get("DERMA_OOD_CHECKPOINT_PATH", "").strip() or DEFAULT_GATE_CKPT_PATH
    policy_path = os.environ.get("DERMA_OOD_POLICY_PATH", "").strip() or DEFAULT_P1_POLICY_PATH
    return {
        "enabled": enabled,
        "mode": mode,
        "mode_valid": mode in SUPPORTED_MODES,
        "ckpt_path": ckpt_path,
        "policy_path": policy_path,
    }


_GATE_CACHE = {
    "cache_key": None,
    "loaded": False,
    "head": None,
    "T_ood": None,
    "anomaly_bank": None,
    "thresholds": None,
    "selected_rule": None,
    "ckpt_sha256": None,
    "policy_sha256": None,
    "error": None,
}


def reset_ood_gate_cache():
    """Clears cached OOD artifacts cleanly (used in unit tests for missing/reloaded checkpoints)."""
    _GATE_CACHE.update({
        "cache_key": None,
        "loaded": False,
        "head": None,
        "T_ood": None,
        "anomaly_bank": None,
        "thresholds": None,
        "selected_rule": None,
        "ckpt_sha256": None,
        "policy_sha256": None,
        "error": None,
    })


def _load_gate_artifacts(ckpt_path: str, policy_path: str) -> dict:
    cache_key = (ckpt_path, policy_path)
    if _GATE_CACHE["cache_key"] == cache_key and (_GATE_CACHE["loaded"] or _GATE_CACHE["error"] is not None):
        return _GATE_CACHE

    reset_ood_gate_cache()
    _GATE_CACHE["cache_key"] = cache_key

    try:
        if not os.path.exists(ckpt_path):
            raise FileNotFoundError(f"OOD gate checkpoint not found: {os.path.basename(ckpt_path)}")
        if not os.path.exists(policy_path):
            raise FileNotFoundError(f"OOD P1 policy config not found: {os.path.basename(policy_path)}")

        ckpt_sha = _sha256_file(ckpt_path)
        policy_sha = _sha256_file(policy_path)

        # Filename-independent canonical SHA-256 verification BEFORE json.load or torch.load
        if policy_sha != CANONICAL_OOD_P11_POLICY_SHA256:
            raise ValueError("OOD policy integrity hash mismatch against canonical P1.1_skin_sum policy.")
        if ckpt_sha != CANONICAL_OOD_CHECKPOINT_SHA256:
            raise ValueError("OOD checkpoint integrity hash mismatch against canonical Phase 2B domain gate.")

        with open(policy_path, "r", encoding="utf-8") as f:
            policy_cfg = json.load(f)

        selected_rule = policy_cfg.get("selected_rule")
        thresholds = policy_cfg.get("thresholds")
        required_keys = {"eps_std", "max_aspect_ratio", "t_skin_valid", "t_ood_hi", "t_ood_warn", "t_accept", "tau_anom_warn", "tau_anom_hi"}
        if selected_rule not in SUPPORTED_RULES or not isinstance(thresholds, dict) or not required_keys.issubset(thresholds.keys()):
            raise ValueError("Invalid OOD P1.1 policy schema or threshold keys.")

        import numpy as np
        import torch

        ckpt = torch.load(ckpt_path, map_location="cpu", weights_only=False)
        if not isinstance(ckpt, dict) or "domain_head_state_dict" not in ckpt or "anomaly_bank" not in ckpt:
            raise ValueError("Invalid OOD checkpoint structure.")

        head = _create_domain_gate_head(in_dim=384, hidden_dim=128, num_classes=3, dropout=0.15)
        head.load_state_dict(ckpt["domain_head_state_dict"], strict=True)
        for p in head.parameters():
            p.requires_grad = False
        head.eval()

        # Precompute float64 numpy views of anomaly bank tensors (read-only)
        raw_bank = ckpt["anomaly_bank"]
        bank_np = {
            "sub_centroids": raw_bank["sub_centroids"].detach().cpu().numpy().astype(np.float64),
            "mu_384": raw_bank["mu_384"].detach().cpu().numpy().astype(np.float64),
            "inv_cov_384": raw_bank["inv_cov_384"].detach().cpu().numpy().astype(np.float64),
            "train_dcos_median": float(raw_bank["train_dcos_median"]),
            "train_dcos_iqr": float(raw_bank["train_dcos_iqr"]),
            "train_maha_median": float(raw_bank["train_maha_median"]),
            "train_maha_iqr": float(raw_bank["train_maha_iqr"]),
        }

        _GATE_CACHE.update({
            "loaded": True,
            "head": head,
            "T_ood": float(ckpt["temperature_T_ood"]),
            "anomaly_bank": bank_np,
            "thresholds": {k: float(thresholds[k]) for k in required_keys},
            "selected_rule": selected_rule,
            "ckpt_sha256": ckpt_sha,
            "policy_sha256": policy_sha,
            "error": None,
        })
        logger.info(
            "Loaded frozen OOD gate (%s, T=%.4f, ckpt_sha256=%s...)",
            selected_rule, _GATE_CACHE["T_ood"], ckpt_sha[:12],
        )
    except Exception as exc:
        logger.error("OOD gate unavailable: %s", exc)
        _GATE_CACHE.update({
            "loaded": False,
            "error": str(exc),
        })

    return _GATE_CACHE


def get_ood_gate_status() -> dict:
    """Returns explicit OOD gate availability/health metadata without exposing raw thresholds to bypass."""
    cfg = get_ood_runtime_config()
    if not cfg["enabled"]:
        return {
            "gate_enabled": False,
            "gate_active": False,
            "ood_ready": False,
            "mode": cfg["mode"],
            "status": "disabled",
            "strict_blocking_active": False,
            "error": None,
        }

    if not cfg["mode_valid"]:
        return {
            "gate_enabled": True,
            "gate_active": False,
            "ood_ready": False,
            "mode": cfg["mode"],
            "status": "unavailable",
            "strict_blocking_active": (cfg["mode"] == "strict"),
            "error": f"Unsupported DERMA_OOD_MODE '{cfg['mode']}'. Expected one of {SUPPORTED_MODES}.",
        }

    state = _load_gate_artifacts(cfg["ckpt_path"], cfg["policy_path"])
    if not state["loaded"]:
        return {
            "gate_enabled": True,
            "gate_active": False,
            "ood_ready": False,
            "mode": cfg["mode"],
            "status": "unavailable",
            "strict_blocking_active": (cfg["mode"] == "strict"),
            "error": state["error"] or "Failed to load frozen OOD artifacts.",
        }

    return {
        "gate_enabled": True,
        "gate_active": True,
        "ood_ready": True,
        "mode": cfg["mode"],
        "status": "ready",
        "policy": state["selected_rule"],
        "ckpt_sha256_prefix": state["ckpt_sha256"][:16] if state["ckpt_sha256"] else None,
        "policy_sha256_prefix": state["policy_sha256"][:16] if state["policy_sha256"] else None,
        "strict_blocking_active": (cfg["mode"] == "strict"),
        "error": None,
    }


def _score_384d_anomaly_single(f384_np, bank: dict) -> float:
    import numpy as np

    f = f384_np.astype(np.float64)
    norm = float(np.linalg.norm(f)) + 1e-8
    f_u = f / norm
    d_cos = float(1.0 - np.max(bank["sub_centroids"] @ f_u))
    centered = f - bank["mu_384"]
    d_maha = float(np.sqrt(max(0.0, float(centered @ bank["inv_cov_384"] @ centered))))
    z_cos = (d_cos - bank["train_dcos_median"]) / bank["train_dcos_iqr"]
    z_maha = (d_maha - bank["train_maha_median"]) / bank["train_maha_iqr"]
    return float(0.5 * z_cos + 0.5 * z_maha)


def disabled_domain_validation_payload() -> dict:
    """Standard explicit response when DERMA_OOD_GATE_ENABLED=false."""
    cfg = get_ood_runtime_config()
    return {
        "gate_enabled": False,
        "gate_active": False,
        "mode": cfg["mode"],
        "status": "disabled",
        "zone": None,
        "predicted_domain": None,
        "display_warning": False,
        "strict_blocking_active": False,
        "banner_title": "OOD Safety Gate Disabled",
        "user_message": "Dermoscopic domain validation gate is disabled by default configuration (DERMA_OOD_GATE_ENABLED=false).",
        "is_medical_diagnosis": False,
    }


def evaluate_ood_gate_from_f384(pil_img, f384_tensor: torch.Tensor) -> dict:
    """
    Evaluates the frozen P1_skin_sum OOD gate from an already-extracted [1, 384] feature vector
    and RGB PIL image. Never stores raw images or raw embeddings.
    """
    cfg = get_ood_runtime_config()
    if not cfg["enabled"]:
        return disabled_domain_validation_payload()

    if not cfg["mode_valid"]:
        return {
            "gate_enabled": True,
            "gate_active": False,
            "mode": cfg["mode"],
            "status": "unavailable",
            "zone": None,
            "predicted_domain": None,
            "display_warning": True,
            "strict_blocking_active": False,
            "banner_title": "OOD Safety Gate Unavailable",
            "user_message": f"Invalid DERMA_OOD_MODE='{cfg['mode']}'; automated dermoscopic domain verification did not execute.",
            "error_reason": f"Unsupported mode '{cfg['mode']}'",
            "is_medical_diagnosis": False,
        }

    state = _load_gate_artifacts(cfg["ckpt_path"], cfg["policy_path"])
    if not state["loaded"]:
        return {
            "gate_enabled": True,
            "gate_active": False,
            "mode": cfg["mode"],
            "status": "unavailable",
            "zone": None,
            "predicted_domain": None,
            "display_warning": True,
            "strict_blocking_active": False,
            "banner_title": "OOD Safety Gate Unavailable",
            "user_message": "Automated dermoscopic domain validation checkpoint is unavailable or failed integrity checks. Results have NOT been verified for dermoscopic domain fit.",
            "error_reason": state["error"],
            "is_medical_diagnosis": False,
        }

    t0 = time.perf_counter()
    try:
        import numpy as np
        import torch
        import torch.nn.functional as F

        w, h = pil_img.size
        aspect_ratio = float(max(w, h) / max(1, min(w, h)))
        pixel_std = float((np.asarray(pil_img, dtype=np.float32) / 255.0).std())

        f_cpu = f384_tensor.detach().cpu().float()
        if f_cpu.ndim == 1:
            f_cpu = f_cpu.unsqueeze(0)

        with torch.inference_mode():
            logits = state["head"](f_cpu)
            probs = F.softmax(logits / state["T_ood"], dim=1).squeeze(0).numpy()

        anom_comb = _score_384d_anomaly_single(f_cpu.squeeze(0).numpy(), state["anomaly_bank"])
        thr = state["thresholds"]

        p_derm = float(probs[0])
        p_clin = float(probs[1])
        p_ood = float(probs[2])
        p_skin = p_derm + p_clin
        pred_idx = int(np.argmax(probs))
        pred_domain = DOMAIN_CLASSES[pred_idx]

        # Exact frozen Phase 2B.1 P1_skin_sum routing predicate
        tier1_fail = (pixel_std < thr["eps_std"]) or (aspect_ratio > thr["max_aspect_ratio"])
        if tier1_fail:
            zone = 1; reason = "tier1_pixel_or_aspect"
        elif p_skin < thr["t_skin_valid"]:
            zone = 1; reason = "p_skin_below_valid"
        elif p_ood > thr["t_ood_hi"]:
            zone = 1; reason = "p_ood_above_hi"
        elif anom_comb > thr["tau_anom_hi"]:
            zone = 1; reason = "anom_above_hi"
        elif pred_idx == 1:
            zone = 2; reason = "borderline_clinical_argmax"
        elif p_derm < thr["t_accept"]:
            zone = 2; reason = "borderline_p_derm_below_accept"
        elif p_ood > thr["t_ood_warn"]:
            zone = 2; reason = "borderline_p_ood_warn"
        elif anom_comb > thr["tau_anom_warn"]:
            zone = 2; reason = "borderline_anom_warn"
        else:
            zone = 3; reason = "accepted_dermoscopic"

        gate_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        mode = cfg["mode"]

        # Privacy-safe structured telemetry (no filenames, no paths, no raw images, no embeddings)
        logger.info(
            "[OOD-GATE] mode=%s rule=%s zone=%d domain=%s reason=%s p_derm=%.4f p_clin=%.4f p_ood=%.4f anom=%.4f gate_ms=%.2f",
            mode, state["selected_rule"], zone, pred_domain, reason, p_derm, p_clin, p_ood, anom_comb, gate_ms,
        )

        if mode == "shadow":
            return {
                "gate_enabled": True,
                "gate_active": True,
                "mode": "shadow",
                "status": "shadow_logged",
                "policy": state["selected_rule"],
                "zone": zone,
                "predicted_domain": pred_domain,
                "domain_confidence": round(float(max(p_derm, p_clin, p_ood)), 4),
                "domain_probabilities": {
                    "dermoscopic_valid": round(p_derm, 4),
                    "clinical_borderline": round(p_clin, 4),
                    "non_dermoscopic_ood": round(p_ood, 4),
                },
                "anomaly_score": round(anom_comb, 4),
                "decision_reason": reason,
                "display_warning": False,
                "strict_blocking_active": False,
                "banner_title": "OOD Gate Shadow Mode Active",
                "user_message": "Domain safety telemetry logged silently (DERMA_OOD_MODE=shadow). Nearest-centroid prediction output is unaltered.",
                "gate_latency_ms": gate_ms,
                "is_medical_diagnosis": False,
            }

        # Strict enforcement (HTTP 422 on Zone 1) & Advisory mode
        is_strict = (mode == "strict")
        if zone == 1:
            status = "non_dermoscopic_rejected" if is_strict else "non_dermoscopic_warning"
            title = (
                "Input Rejected: Non-Dermoscopic Image Detected"
                if is_strict
                else "Potential Non-Dermoscopic Image Detected"
            )
            msg = (
                "The uploaded image was classified outside the contact dermoscopy domain "
                "(for example, an ordinary photograph, face, scenery, everyday object, UI screenshot, or non-skin scan). "
                + (
                    "Lesion classification, Grad-CAM, and PDF generation have been blocked to prevent spurious closed-set predictions."
                    if is_strict
                    else "The 7-class prototype distances below are non-diagnostic research outputs and may be unreliable."
                )
            )
            display_warning = True
        elif zone == 2:
            if is_strict:
                status = "clinical_borderline_rejected"
                title = "Input Suitability Unverified: Dermoscopic Scan Required (Zone 2)"
                msg = (
                    "This image's suitability for the contact dermoscopy classification model cannot be established "
                    "(borderline clinical photography, macro capture, unusual illumination, or atypical features). "
                    "Seven-class lesion classification, Grad-CAM, and PDF report generation were blocked to prevent unreliable closed-set guesses. "
                    "Next step: use a suitable contact dermoscopic image."
                )
            else:
                status = "clinical_borderline"
                title = "Clinical / Borderline Image Advisory (Zone 2)"
                msg = (
                    "Domain check detected borderline characteristics (such as macro clinical photography, "
                    "unusual illumination, or outlier structural features). Interpret closed-set prototype distances with caution; "
                    "this research prototype has limited generalization outside curated contact dermoscopy."
                )
            display_warning = True
        else:
            status = "accepted_dermoscopic"
            title = "Dermoscopic Image Accepted (Research Prototype Only)"
            msg = (
                "Input aligns with the verified dermoscopic domain prior to nearest-centroid prototype matching. "
                "Outputs reflect closed-set 7-class HAM10000 prototype distances only (not a medical diagnosis; external clinic generalization is limited)."
            )
            display_warning = False

        return {
            "gate_enabled": True,
            "gate_active": True,
            "mode": mode,
            "status": status,
            "policy": state["selected_rule"],
            "zone": zone,
            "predicted_domain": pred_domain,
            "domain_confidence": round(float(max(p_derm, p_clin, p_ood)), 4),
            "domain_probabilities": {
                "dermoscopic_valid": round(p_derm, 4),
                "clinical_borderline": round(p_clin, 4),
                "non_dermoscopic_ood": round(p_ood, 4),
            },
            "anomaly_score": round(anom_comb, 4),
            "decision_reason": reason,
            "display_warning": display_warning,
            "strict_blocking_active": is_strict,
            "strict_blocking_deferred": False,
            "banner_title": title,
            "user_message": msg,
            "gate_latency_ms": gate_ms,
            "is_medical_diagnosis": False,
        }
    except Exception as exc:
        logger.error("OOD gate evaluation failed unexpectedly: %s", exc)
        return {
            "gate_enabled": True,
            "gate_active": False,
            "mode": cfg["mode"],
            "status": "unavailable",
            "zone": None,
            "predicted_domain": None,
            "display_warning": True,
            "strict_blocking_active": (cfg["mode"] == "strict"),
            "banner_title": "OOD Safety Gate Unavailable",
            "user_message": "OOD gate evaluation encountered an error; input domain could not be verified.",
            "error_reason": "Internal gate evaluation failure",
            "is_medical_diagnosis": False,
        }


def build_ood_rejection_detail(domain_validation: dict) -> dict:
    """Builds canonical structured HTTP 422 JSON detail payload for rejected Zone 1 and Zone 2 inputs."""
    zone = domain_validation.get("zone")
    is_zone2 = zone == 2
    default_title = (
        "Input Suitability Unverified: Dermoscopic Scan Required (Zone 2)"
        if is_zone2
        else "Input Rejected: Non-Dermoscopic Image Detected"
    )
    default_msg = (
        "Image suitability for the contact dermoscopy classification model cannot be established; lesion classification is blocked. "
        "Next step: use a suitable contact dermoscopic image."
        if is_zone2
        else "The uploaded image fell outside the verified contact dermoscopy domain and was rejected prior to lesion inference."
    )
    return {
        "error_code": "DERMOSCOPIC_SUITABILITY_UNVERIFIED" if is_zone2 else "NON_DERMOSCOPIC_INPUT_REJECTED",
        "status": "rejected",
        "banner_title": domain_validation.get("banner_title") or default_title,
        "message": domain_validation.get("user_message") or default_msg,
        "recommended_next_step": "Use a suitable contact dermoscopic image.",
        "domain_validation": domain_validation,
        "rejected_predictions": True,
        "is_medical_diagnosis": False,
    }
