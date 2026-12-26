"""
Model Utility Functions for Parameter Counts, Size Calculation, Forward-Pass Latency,
and State Dict Integrity Inspection.
"""

import os
import time
import json
import torch
import torch.nn as nn

def count_parameters(model: nn.Module):
    """
    Returns total, trainable, and non-trainable parameter counts.
    """
    total_params = sum(p.numel() for p in model.parameters())
    trainable_params = sum(p.numel() for p in model.parameters() if p.requires_grad)
    non_trainable_params = total_params - trainable_params
    
    return {
        "total": total_params,
        "trainable": trainable_params,
        "non_trainable": non_trainable_params,
        "total_millions": round(total_params / 1e6, 3),
        "trainable_millions": round(trainable_params / 1e6, 3)
    }

def get_model_size_mb(model: nn.Module, temp_filename="temp_checkpoint_size.pt"):
    """
    Calculates the approximate disk size of the model state_dict checkpoint in Megabytes (MB).
    """
    os.makedirs("checkpoints", exist_ok=True)
    temp_path = os.path.join("checkpoints", temp_filename)
    try:
        torch.save(model.state_dict(), temp_path)
        size_bytes = os.path.getsize(temp_path)
        size_mb = size_bytes / (1024 * 1024)
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass
        return round(size_mb, 2)
    except Exception:
        param_count = sum(p.numel() for p in model.parameters())
        size_mb = (param_count * 4) / (1024 * 1024)
        return round(size_mb, 2)

def measure_forward_latency(model: nn.Module, input_shape=(1, 3, 224, 224), num_runs=5):
    """
    Measures forward-pass execution latency in milliseconds.
    """
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = model.to(device)
    model.eval()

    dummy_input = torch.randn(*input_shape).to(device)

    # Warmup
    with torch.no_grad():
        for _ in range(2):
            _ = model(dummy_input)

    times = []
    with torch.no_grad():
        for _ in range(num_runs):
            t0 = time.perf_counter()
            _ = model(dummy_input)
            if device.type == "cuda":
                torch.cuda.synchronize()
            t1 = time.perf_counter()
            times.append((t1 - t0) * 1000.0)

    mean_latency = float(round(sum(times) / len(times), 2))
    return {
        "batch_size": input_shape[0],
        "input_shape": list(input_shape),
        "mean_latency_ms": mean_latency,
        "device": str(device)
    }

def verify_state_dict_save_load(model: nn.Module, temp_filename="test_state_dict.pt"):
    """
    Verifies that model state_dict can be saved to disk and loaded back cleanly.
    Ensures file streams are explicitly closed to prevent Windows file locking issues.
    """
    os.makedirs("checkpoints", exist_ok=True)
    temp_path = os.path.join("checkpoints", temp_filename)
    try:
        torch.save(model.state_dict(), temp_path)
        with open(temp_path, "rb") as f:
            state_dict_loaded = torch.load(f, weights_only=True)
        model.load_state_dict(state_dict_loaded, strict=True)
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass
        return True
    except Exception as e:
        print(f"[Warning] Save/load verification failed: {e}")
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass
        return False

def generate_model_comparison_report(lightweight_model: nn.Module, baseline_model: nn.Module, save_path="results/model_comparison.json"):
    """
    Generates comprehensive JSON comparison report comparing Baseline ViT-B/16 vs Lightweight MobileViT.
    """
    os.makedirs("results", exist_ok=True)
    device = "cuda" if torch.cuda.is_available() else "cpu"

    lw_params = count_parameters(lightweight_model)
    lw_size = get_model_size_mb(lightweight_model)
    lw_lat_b1 = measure_forward_latency(lightweight_model, input_shape=(1, 3, 224, 224))
    lw_lat_b4 = measure_forward_latency(lightweight_model, input_shape=(4, 3, 224, 224))

    bs_params = count_parameters(baseline_model)
    bs_size = get_model_size_mb(baseline_model)
    bs_lat_b1 = measure_forward_latency(baseline_model, input_shape=(1, 3, 224, 224))
    bs_lat_b4 = measure_forward_latency(baseline_model, input_shape=(4, 3, 224, 224))

    param_reduction = round((1.0 - (lw_params['total'] / bs_params['total'])) * 100, 2)
    size_reduction = round((1.0 - (lw_size / bs_size)) * 100, 2)

    report = {
        "execution_mode": device,
        "cuda_available": torch.cuda.is_available(),
        "gpu_name": torch.cuda.get_device_name(0) if torch.cuda.is_available() else "N/A",
        "models": {
            "lightweight_vit": {
                "architecture_name": "MobileViT (Lightweight ViT)",
                "total_parameters": lw_params["total"],
                "trainable_parameters": lw_params["trainable"],
                "non_trainable_parameters": lw_params["non_trainable"],
                "parameters_millions": lw_params["total_millions"],
                "model_size_mb": lw_size,
                "input_shape": [1, 3, 224, 224],
                "output_shape": [1, 7],
                "forward_pass_latency_batch_1_ms": lw_lat_b1["mean_latency_ms"],
                "forward_pass_latency_batch_4_ms": lw_lat_b4["mean_latency_ms"]
            },
            "baseline_vit": {
                "architecture_name": "ViT-B/16 (Baseline ViT)",
                "total_parameters": bs_params["total"],
                "trainable_parameters": bs_params["trainable"],
                "non_trainable_parameters": bs_params["non_trainable"],
                "parameters_millions": bs_params["total_millions"],
                "model_size_mb": bs_size,
                "input_shape": [1, 3, 224, 224],
                "output_shape": [1, 7],
                "forward_pass_latency_batch_1_ms": bs_lat_b1["mean_latency_ms"],
                "forward_pass_latency_batch_4_ms": bs_lat_b4["mean_latency_ms"]
            }
        },
        "efficiency_gains": {
            "parameter_reduction_percentage": f"{param_reduction}%",
            "model_size_reduction_percentage": f"{size_reduction}%"
        }
    }

    with open(save_path, "w") as f:
        json.dump(report, f, indent=2)

    print(f"[Model Utils] Saved model comparison report to '{save_path}'")
    return report
