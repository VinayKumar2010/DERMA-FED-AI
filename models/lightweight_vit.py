"""
Lightweight / Token-Efficient Vision Transformer Architecture (MobileViT / LightweightViT)
Designed specifically for resource-efficient Federated Learning on skin lesion classification.
"""

import math
import torch
import torch.nn as nn
import torch.nn.functional as F

class ConvLayer(nn.Module):
    """Convolution + BatchNorm + SiLU activation helper"""
    def __init__(self, in_channels, out_channels, kernel_size=3, stride=1, padding=1):
        super().__init__()
        self.conv = nn.Conv2d(in_channels, out_channels, kernel_size, stride, padding, bias=False)
        self.bn = nn.BatchNorm2d(out_channels)
        self.act = nn.SiLU()

    def forward(self, x):
        return self.act(self.bn(self.conv(x)))

class InvertedResidual(nn.Module):
    """Inverted Residual Block (MobileNetV2 style)"""
    def __init__(self, in_channels, out_channels, stride=1, expand_ratio=2):
        super().__init__()
        self.stride = stride
        hidden_dim = int(in_channels * expand_ratio)
        self.use_res_connect = self.stride == 1 and in_channels == out_channels

        layers = []
        if expand_ratio != 1:
            # 1x1 expansion
            layers.append(ConvLayer(in_channels, hidden_dim, kernel_size=1, stride=1, padding=0))
        # 3x3 depthwise conv
        layers.extend([
            nn.Conv2d(hidden_dim, hidden_dim, 3, stride, 1, groups=hidden_dim, bias=False),
            nn.BatchNorm2d(hidden_dim),
            nn.SiLU(),
            # 1x1 pointwise linear projection
            nn.Conv2d(hidden_dim, out_channels, 1, 1, 0, bias=False),
            nn.BatchNorm2d(out_channels)
        ])
        self.conv = nn.Sequential(*layers)

    def forward(self, x):
        if self.use_res_connect:
            return x + self.conv(x)
        return self.conv(x)

class TransformerEncoderBlock(nn.Module):
    """Standard Transformer Encoder Block with Multi-Head Self-Attention"""
    def __init__(self, embed_dim, num_heads=4, mlp_ratio=2.0, dropout=0.1):
        super().__init__()
        self.norm1 = nn.LayerNorm(embed_dim)
        self.attn = nn.MultiheadAttention(embed_dim, num_heads, dropout=dropout, batch_first=True)
        self.norm2 = nn.LayerNorm(embed_dim)
        
        hidden_dim = int(embed_dim * mlp_ratio)
        self.mlp = nn.Sequential(
            nn.Linear(embed_dim, hidden_dim),
            nn.SiLU(),
            nn.Dropout(dropout),
            nn.Linear(hidden_dim, embed_dim),
            nn.Dropout(dropout)
        )

    def forward(self, x):
        norm_x = self.norm1(x)
        attn_out, _ = self.attn(norm_x, norm_x, norm_x)
        x = x + attn_out
        x = x + self.mlp(self.norm2(x))
        return x

class MobileViTBlock(nn.Module):
    """
    MobileViT Block combining local representations (Conv) and global representations (Transformer).
    """
    def __init__(self, in_channels, out_channels, d_model, patch_size=(2, 2), num_transformer_blocks=2):
        super().__init__()
        self.patch_h, self.patch_w = patch_size
        self.d_model = d_model

        # Local representation
        self.local_conv1 = ConvLayer(in_channels, in_channels, kernel_size=3, stride=1, padding=1)
        self.local_conv2 = nn.Conv2d(in_channels, d_model, kernel_size=1, stride=1, padding=0, bias=False)

        # Global representation (Transformers)
        self.transformer_blocks = nn.ModuleList([
            TransformerEncoderBlock(embed_dim=d_model, num_heads=4, mlp_ratio=2.0)
            for _ in range(num_transformer_blocks)
        ])
        self.norm = nn.LayerNorm(d_model)

        # Fusion layers
        self.fusion_conv1 = ConvLayer(d_model, in_channels, kernel_size=1, stride=1, padding=0)
        self.fusion_conv2 = ConvLayer(2 * in_channels, out_channels, kernel_size=3, stride=1, padding=1)

    def forward(self, x):
        orig_H, orig_W = x.shape[2], x.shape[3]
        ph, pw = self.patch_h, self.patch_w
        
        # Dynamic padding if spatial dimensions are not divisible by patch_size
        pad_h = (ph - orig_H % ph) % ph
        pad_w = (pw - orig_W % pw) % pw
        if pad_h > 0 or pad_w > 0:
            x = F.pad(x, (0, pad_w, 0, pad_h), mode='reflect')
            
        res = x.clone()

        # Local representations
        x = self.local_conv1(x)
        x = self.local_conv2(x) # (B, d_model, H, W)

        B, C, H, W = x.shape
        num_patches_h, num_patches_w = H // ph, W // pw
        num_patches = num_patches_h * num_patches_w
        patch_size_flat = ph * pw

        # Unfold into patches -> (B, num_patches, patch_size_flat, d_model) -> reshape for Transformer
        # Re-arrange: B, C, H, W -> B, C, num_patches_h, ph, num_patches_w, pw
        x = x.view(B, C, num_patches_h, ph, num_patches_w, pw)
        x = x.permute(0, 3, 5, 2, 4, 1).contiguous() # (B, ph, pw, num_patches_h, num_patches_w, C)
        x = x.view(B * patch_size_flat, num_patches, C) # (B * P, N, d_model)

        # Transformer blocks
        for block in self.transformer_blocks:
            x = block(x)
        x = self.norm(x)

        # Fold patches back: (B * P, N, C) -> (B, C, H, W)
        x = x.view(B, ph, pw, num_patches_h, num_patches_w, C)
        x = x.permute(0, 5, 3, 1, 4, 2).contiguous() # (B, C, num_patches_h, ph, num_patches_w, pw)
        x = x.view(B, C, H, W)

        # Fusion
        x = self.fusion_conv1(x)
        x = torch.cat([res, x], dim=1) # Concatenate along channels
        x = self.fusion_conv2(x)
        
        # Crop back to original spatial dimensions if padded
        if pad_h > 0 or pad_w > 0:
            x = x[:, :, :orig_H, :orig_W]
            
        return x

class MobileViT(nn.Module):
    """
    Lightweight MobileViT Model for 7-class Skin Lesion Classification.
    Parameters: ~1.8 Million (vs ~86M for ViT-B/16).
    """
    def __init__(self, in_channels=3, num_classes=7):
        super().__init__()
        
        # Stem
        self.stem = ConvLayer(in_channels, 16, kernel_size=3, stride=2, padding=1) # 224x224 -> 112x112
        
        # Body
        self.stage1 = InvertedResidual(16, 32, stride=1, expand_ratio=2) # 112x112
        self.stage2 = nn.Sequential(
            InvertedResidual(32, 48, stride=2, expand_ratio=2), # 112x112 -> 56x56
            InvertedResidual(48, 48, stride=1, expand_ratio=2)
        )
        self.stage3 = nn.Sequential(
            InvertedResidual(48, 64, stride=2, expand_ratio=2), # 56x56 -> 28x28
            MobileViTBlock(in_channels=64, out_channels=64, d_model=96, num_transformer_blocks=2)
        )
        self.stage4 = nn.Sequential(
            InvertedResidual(64, 80, stride=2, expand_ratio=2), # 28x28 -> 14x14
            MobileViTBlock(in_channels=80, out_channels=80, d_model=120, num_transformer_blocks=4)
        )
        self.stage5 = nn.Sequential(
            InvertedResidual(80, 96, stride=2, expand_ratio=2), # 14x14 -> 7x7
            MobileViTBlock(in_channels=96, out_channels=96, d_model=144, num_transformer_blocks=3)
        )

        # Head
        self.conv_1x1 = ConvLayer(96, 320, kernel_size=1, stride=1, padding=0)
        self.pool = nn.AdaptiveAvgPool2d((1, 1))
        self.classifier = nn.Linear(320, num_classes)

    def forward(self, x, return_features=False):
        x = self.stem(x)
        x = self.stage1(x)
        x = self.stage2(x)
        x = self.stage3(x)
        x = self.stage4(x)
        x = self.stage5(x)
        x = self.conv_1x1(x)
        x = self.pool(x)
        features = torch.flatten(x, 1)
        logits = self.classifier(features)
        if return_features:
            return logits, features
        return logits

import timm

class MobileViTRecalibrated(nn.Module):
    """
    MobileViT model initialized from official ImageNet-1k pretrained weights (cvnets_in1k).
    Features are extracted at 320 dimensions to maintain 100% compatibility with
    the project's 320-D interface contract, prototypes, and Grad-CAM.
      - 'b5_cosine' (default): Phase B exp_b5 Round 11 LayerNorm MLP projection + L2 cosine weights
      - 'phase47_bn': Legacy Phase 47 BatchNorm1d + SiLU + Linear head (for rollback compatibility)
    """
    def __init__(self, in_channels=3, num_classes=7, embed_dim=320, pretrained=True, head_variant="b5_cosine", cosine_scale=16.0):
        super().__init__()
        self.backbone = timm.create_model('mobilevit_xs.cvnets_in1k', pretrained=pretrained, num_classes=0)
        in_features = 384
        self.embed_dim = embed_dim
        self.head_variant = head_variant
        self.cosine_scale = float(cosine_scale)

        if head_variant == "b5_cosine":
            self.proj = nn.Sequential(
                nn.Linear(in_features, embed_dim),
                nn.LayerNorm(embed_dim),
                nn.GELU(),
                nn.Dropout(0.15),
                nn.Linear(embed_dim, embed_dim),
            )
            self.cosine_weight = nn.Parameter(torch.empty(num_classes, embed_dim))
            nn.init.xavier_uniform_(self.cosine_weight)
        elif head_variant == "phase47_bn":
            self.proj = nn.Sequential(
                nn.Linear(in_features, embed_dim),
                nn.BatchNorm1d(embed_dim),
                nn.SiLU()
            )
            self.classifier = nn.Linear(embed_dim, num_classes)
            nn.init.kaiming_normal_(self.proj[0].weight, mode='fan_out', nonlinearity='relu')
            nn.init.zeros_(self.proj[0].bias)
            nn.init.zeros_(self.classifier.bias)
        else:
            raise ValueError(f"Unsupported head_variant: {head_variant}")
        
    def forward_features_map(self, x):
        """Returns spatial feature map [B, 384, H/32, W/32] for Grad-CAM explainability."""
        return self.backbone.forward_features(x)
        
    def forward(self, x, return_features=False):
        feat_map = self.backbone.forward_features(x)
        pooled = self.backbone.forward_head(feat_map, pre_logits=True)
        features = self.proj(pooled)
        if self.head_variant == "b5_cosine":
            z_norm = F.normalize(features, p=2, dim=1)
            w_norm = F.normalize(self.cosine_weight, p=2, dim=1)
            logits = self.cosine_scale * (z_norm @ w_norm.t())
        else:
            logits = self.classifier(features)
        if return_features:
            return logits, features
        return logits

def get_lightweight_vit(num_classes=7, pretrained=True, head_variant="b5_cosine"):
    """Factory function for Lightweight ViT model (Phase B exp_b5 or Phase 47 rollback)."""
    return MobileViTRecalibrated(num_classes=num_classes, embed_dim=320, pretrained=pretrained, head_variant=head_variant)

if __name__ == "__main__":
    model = get_lightweight_vit()
    dummy_input = torch.randn(2, 3, 256, 256)
    out = model(dummy_input)
    print(f"MobileViT Output Shape: {out.shape}")
    num_params = sum(p.numel() for p in model.parameters())
    print(f"Total Parameters: {num_params:,} (~{num_params / 1e6:.2f}M)")
