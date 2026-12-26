"""
Client-Side Differential Privacy Utility Module.
Implements L2 update norm clipping and calibrated Gaussian noise injection for local FL model updates.
Mechanism Description: client-side Gaussian noise-based differential privacy mechanism with update clipping.
"""

import copy
import torch
import numpy as np
from typing import Dict, Tuple

def apply_client_differential_privacy(
    state_dict_or_diff: Dict[str, torch.Tensor],
    clip_norm: float = 1.0,
    noise_multiplier: float = 0.1,
    seed: int = None,
    dp_enabled: bool = True
) -> Tuple[Dict[str, torch.Tensor], Dict]:
    """
    Applies L2 norm clipping and calibrated Gaussian noise addition to client model updates/deltas.
    
    Formula:
        u = local_update
        u_clipped = u * min(1, C / ||u||_2)
        noise ~ N(0, (sigma * C)^2)
        u_private = u_clipped + noise
        
    Args:
        state_dict_or_diff: Dict mapping tensor names to PyTorch parameter tensors.
        clip_norm: L2 clipping norm threshold (C).
        noise_multiplier: Ratio of Gaussian noise std to clip_norm (sigma).
        seed: Random seed for noise reproducibility.
        dp_enabled: Master flag to enable/disable DP protection.
        
    Returns:
        protected_update: Dict mapping parameter names to DP-protected tensors.
        privacy_metrics: Dict containing detailed privacy execution statistics.
    """
    param_count = sum(p.numel() for p in state_dict_or_diff.values() if p.is_floating_point())

    # 1. Handle DP Disabled Mode
    if not dp_enabled:
        total_norm_sq = sum(
            torch.sum(p.detach().to(torch.float64) ** 2).item()
            for p in state_dict_or_diff.values() if p.is_floating_point()
        )
        l2_norm = np.sqrt(total_norm_sq)
        
        metrics = {
            "dp_enabled": False,
            "l2_norm_before_clipping": round(float(l2_norm), 6),
            "clipping_norm": float(clip_norm),
            "clipping_factor": 1.0,
            "l2_norm_after_clipping": round(float(l2_norm), 6),
            "noise_multiplier": float(noise_multiplier),
            "noise_std": 0.0,
            "l2_norm_after_noise": round(float(l2_norm), 6),
            "parameters_affected": param_count,
            "mechanism_description": "client-side Gaussian noise-based differential privacy mechanism with update clipping (DISABLED)"
        }
        return copy.deepcopy(state_dict_or_diff), metrics

    # Set seed if provided
    if seed is not None:
        torch.manual_seed(seed)

    # 2. Compute total L2 norm before clipping (floating point weight tensors only)
    total_norm_sq = 0.0
    for p in state_dict_or_diff.values():
        if p.is_floating_point():
            total_norm_sq += torch.sum(p.detach().to(torch.float64) ** 2).item()
    l2_norm_before = np.sqrt(total_norm_sq)

    # 3. Compute clipping factor
    if l2_norm_before > 0:
        clipping_factor = min(1.0, float(clip_norm) / float(l2_norm_before))
    else:
        clipping_factor = 1.0

    # 4. Perform L2 norm clipping & Gaussian noise addition
    noise_std = float(noise_multiplier) * float(clip_norm)
    protected_update = {}

    clipped_norm_sq = 0.0
    after_noise_norm_sq = 0.0

    for name, p in state_dict_or_diff.items():
        if not p.is_floating_point():
            # Preserve non-floating point buffers (e.g., int64 num_batches_tracked) unchanged
            protected_update[name] = copy.deepcopy(p)
            continue

        # Clip tensor
        clipped_tensor = p.detach() * clipping_factor
        clipped_norm_sq += torch.sum(clipped_tensor.to(torch.float64) ** 2).item()

        # Add Gaussian noise
        if noise_std > 0.0:
            noise = torch.randn_like(clipped_tensor, device=clipped_tensor.device, dtype=clipped_tensor.dtype) * noise_std
            private_tensor = clipped_tensor + noise
        else:
            private_tensor = clipped_tensor

        after_noise_norm_sq += torch.sum(private_tensor.to(torch.float64) ** 2).item()
        protected_update[name] = private_tensor

    l2_norm_after_clip = np.sqrt(clipped_norm_sq)
    l2_norm_after_noise = np.sqrt(after_noise_norm_sq)

    metrics = {
        "dp_enabled": True,
        "l2_norm_before_clipping": round(float(l2_norm_before), 6),
        "clipping_norm": float(clip_norm),
        "clipping_factor": round(float(clipping_factor), 6),
        "l2_norm_after_clipping": round(float(l2_norm_after_clip), 6),
        "noise_multiplier": float(noise_multiplier),
        "noise_std": round(float(noise_std), 6),
        "l2_norm_after_noise": round(float(l2_norm_after_noise), 6),
        "parameters_affected": param_count,
        "mechanism_description": "client-side Gaussian noise-based differential privacy mechanism with update clipping"
    }

    return protected_update, metrics
