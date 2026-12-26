"""
Baseline Vision Transformer Architecture (ViT-B/16)
Used as a heavy baseline model (~86 Million parameters) to compare parameter efficiency,
training latency, and communication cost against the proposed Lightweight MobileViT model.
"""

import torch
import torch.nn as nn
import torchvision.models as models

class BaselineViT(nn.Module):
    """
    Standard Vision Transformer (ViT-B/16) initialized for 7-class classification.
    """
    def __init__(self, num_classes=7, pretrained=False):
        super().__init__()
        weights = models.ViT_B_16_Weights.DEFAULT if pretrained else None
        self.vit = models.vit_b_16(weights=weights)
        # Replace 1000-class head with 7-class skin lesion head
        in_features = self.vit.heads.head.in_features
        self.vit.heads.head = nn.Linear(in_features, num_classes)

    def forward(self, x):
        return self.vit(x)

def get_baseline_vit(num_classes=7, pretrained=False):
    """Factory function for Baseline ViT-B/16 model"""
    return BaselineViT(num_classes=num_classes, pretrained=pretrained)

if __name__ == "__main__":
    model = get_baseline_vit()
    dummy_input = torch.randn(1, 3, 224, 224)
    out = model(dummy_input)
    print(f"ViT-B/16 Output Shape: {out.shape}")
    num_params = sum(p.numel() for p in model.parameters())
    print(f"Total Parameters: {num_params:,} (~{num_params / 1e6:.2f}M)")
