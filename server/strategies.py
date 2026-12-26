"""
Custom Federated Learning Strategies and Simulation Engine for FedAvg and FedProx.
Handles weighted parameter aggregation, FedProx proximal loss, client-side Differential Privacy protection,
server evaluation on reserved validation split, communication payload accounting, and separate strategy checkpointing.
"""

import os
import copy
import json
import time
import numpy as np
import torch
import torch.nn as nn
from typing import Dict, List, Tuple, Optional

from models.lightweight_vit import get_lightweight_vit
from models.baseline_vit import get_baseline_vit
from utils.data_loader import get_dataloader, SkinCancerDataset
from utils.trainer import LocalTrainer
from utils.metrics import compute_classification_metrics
from utils.differential_privacy import apply_client_differential_privacy

def compute_model_parameter_bytes(model: nn.Module) -> int:
    """
    Calculates approximate raw float32 parameter byte size of model weights.
    """
    total_params = sum(p.numel() for p in model.parameters())
    return total_params * 4 # 4 bytes per float32 parameter

def federated_weighted_avg(client_state_dicts: List[Dict[str, torch.Tensor]], sample_counts: List[int]) -> Dict[str, torch.Tensor]:
    """
    Computes standard weighted parameter average: w_global = sum( (n_k / N) * w_k ).
    Mathematically exact weighted FedAvg aggregation.
    """
    total_samples = sum(sample_counts)
    if total_samples == 0:
        raise ValueError("Total sample count across clients cannot be zero.")

    first_sd = client_state_dicts[0]
    global_sd = {}

    for key in first_sd.keys():
        weighted_tensor = torch.zeros_like(first_sd[key], dtype=torch.float32)
        for sd, count in zip(client_state_dicts, sample_counts):
            weight = count / float(total_samples)
            weighted_tensor += weight * sd[key].to(torch.float32)
        global_sd[key] = weighted_tensor.to(first_sd[key].dtype)

    return global_sd

def run_federated_simulation(
    strategy: str = "fedprox",
    model_type: str = "lightweight",
    rounds: int = 2,
    local_epochs: int = 1,
    batch_size: int = 4,
    learning_rate: float = 0.001,
    proximal_mu: float = 0.1,
    dp_enabled: bool = False,
    clip_norm: float = 1.0,
    noise_multiplier: float = 0.1,
    seed: int = 42,
    checkpoint_name: str = None,
    history_name: str = None
) -> Tuple[Dict, str]:
    """
    Runs FL simulation for FedAvg / FedProx across 4 Virtual Hospitals (Hospital A, B, C, D).
    Guarantees client local training on local training partition ONLY and server evaluation on reserved validation split.
    Optionally applies Client-Side Differential Privacy (L2 clipping & Gaussian noise) to local updates.
    Tracks communication bytes, round metrics, and saves strategy checkpoints.
    """
    torch.manual_seed(seed)
    np.random.seed(seed)
    
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    os.makedirs("checkpoints", exist_ok=True)
    os.makedirs("results", exist_ok=True)

    strategy_clean = strategy.lower()
    actual_mu = proximal_mu if strategy_clean == "fedprox" else 0.0

    if checkpoint_name is None:
        checkpoint_name = f"{strategy_clean}_checkpoint.pt"
    if history_name is None:
        history_name = f"{strategy_clean}_history.json"

    # 1. Instantiate Global Model architecture
    if model_type.lower() == "baseline":
        global_model = get_baseline_vit(num_classes=7).to(device)
    else:
        global_model = get_lightweight_vit(num_classes=7).to(device)

    # 2. Setup Server Validation DataLoader (Isolated Server Validation Split)
    val_loader = get_dataloader("dataset/raw", split="val", batch_size=batch_size, shuffle=False, is_training=False)

    # 3. Setup Hospital Client Training DataLoaders (Local Training Split ONLY)
    hospitals = ["hospital_A", "hospital_B", "hospital_C", "hospital_D"]
    hospital_display = ["Hospital A", "Hospital B", "Hospital C", "Hospital D"]

    client_dataloaders = {}
    client_sample_counts = {}

    for h in hospitals:
        h_dir = os.path.join("dataset", h)
        loader = get_dataloader(h_dir, batch_size=batch_size, shuffle=True, is_training=True)
        client_dataloaders[h] = loader
        client_sample_counts[h] = len(loader.dataset)

    param_bytes_per_model = compute_model_parameter_bytes(global_model)
    total_training_samples = sum(client_sample_counts.values())

    print(f"\n[*] FL Simulation Engine Initialized:")
    print(f"  - Strategy         : {strategy_clean.upper()} (mu={actual_mu})")
    print(f"  - Model            : {model_type.upper()}")
    print(f"  - Client-Side DP   : {dp_enabled} (clip_norm={clip_norm}, noise_mult={noise_multiplier})")
    print(f"  - Rounds           : {rounds} | Local Epochs: {local_epochs}")
    print(f"  - Active Clients   : {len(hospitals)} ({', '.join(hospital_display)})")
    print(f"  - Total Train Set  : {total_training_samples} samples across clients")
    print(f"  - Server Val Set   : {len(val_loader.dataset)} samples (Isolated)")
    print(f"  - Param Size/Model : {param_bytes_per_model / (1024*1024):.2f} MB")

    history = {
        "strategy": strategy_clean,
        "model_type": model_type,
        "proximal_mu": actual_mu,
        "dp_enabled": dp_enabled,
        "clip_norm": clip_norm if dp_enabled else None,
        "noise_multiplier": noise_multiplier if dp_enabled else None,
        "total_rounds": rounds,
        "local_epochs": local_epochs,
        "seed": seed,
        "round": [],
        "train_loss": [],
        "train_accuracy": [],
        "val_loss": [],
        "val_accuracy": [],
        "val_precision": [],
        "val_recall": [],
        "val_f1": [],
        "val_auc": [],
        "confusion_matrix": None,
        "active_clients_count": [],
        "bytes_server_to_client": [],
        "bytes_client_to_server": [],
        "bytes_round_total": [],
        "cumulative_bytes": []
    }

    cumulative_bytes = 0
    start_sim_time = time.time()
    last_val_metrics = None

    for r in range(1, rounds + 1):
        r_start_time = time.time()
        print(f"\n--- FEDERATED ROUND {r}/{rounds} ({strategy_clean.upper()}) ---")

        # Global parameters sent to clients
        global_state_dict = copy.deepcopy(global_model.state_dict())
        
        # Payload: Server -> 4 Clients
        s2c_bytes = len(hospitals) * param_bytes_per_model
        
        client_updated_weights = []
        client_fit_losses = []
        client_fit_accs = []
        counts_for_agg = []

        # Local Client Training Step
        for i, h in enumerate(hospitals):
            c_loader = client_dataloaders[h]
            n_k = client_sample_counts[h]
            
            if n_k == 0:
                continue

            # Instantiate client local model with current global parameters
            client_model = copy.deepcopy(global_model)
            client_trainer = LocalTrainer(client_model, device=device, learning_rate=learning_rate)

            # Local fit for local_epochs
            c_loss, c_acc = 0.0, 0.0
            for _ in range(local_epochs):
                train_m = client_trainer.train_epoch(
                    dataloader=c_loader,
                    global_model_params=global_state_dict,
                    proximal_mu=actual_mu
                )
                c_loss = train_m["loss"]
                c_acc = train_m["accuracy"]

            local_sd = copy.deepcopy(client_model.state_dict())

            # Apply Client-Side Differential Privacy to local update delta if enabled
            if dp_enabled:
                update_delta = {k: local_sd[k] - global_state_dict[k] for k in local_sd}
                prot_delta, _ = apply_client_differential_privacy(
                    update_delta,
                    clip_norm=clip_norm,
                    noise_multiplier=noise_multiplier,
                    seed=seed + r * 10 + i,
                    dp_enabled=True
                )
                # Reconstruct protected state dict
                protected_sd = {k: global_state_dict[k] + prot_delta[k] for k in local_sd}
                client_updated_weights.append(protected_sd)
            else:
                client_updated_weights.append(local_sd)

            counts_for_agg.append(n_k)
            client_fit_losses.append(c_loss)
            client_fit_accs.append(c_acc)

        # Payload: 4 Clients -> Server
        c2s_bytes = len(client_updated_weights) * param_bytes_per_model
        round_bytes = s2c_bytes + c2s_bytes
        cumulative_bytes += round_bytes

        # Aggregate client model updates using weighted FedAvg
        new_global_weights = federated_weighted_avg(client_updated_weights, counts_for_agg)
        global_model.load_state_dict(new_global_weights)

        # Server Global Evaluation on Reserved Validation Split
        eval_trainer = LocalTrainer(global_model, device=device)
        val_metrics = eval_trainer.evaluate(val_loader)
        last_val_metrics = val_metrics

        # Compute weighted training metrics across clients
        weighted_train_loss = sum(l * c for l, c in zip(client_fit_losses, counts_for_agg)) / total_training_samples
        weighted_train_acc = sum(a * c for a, c in zip(client_fit_accs, counts_for_agg)) / total_training_samples

        auc_str = f"{val_metrics['auc']:.4f}" if isinstance(val_metrics.get("auc"), (int, float)) and val_metrics.get("auc") > 0 else "N/A (insufficient class diversity)"

        print(f"  [Server Eval R{r}] Train Loss: {weighted_train_loss:.4f} | Train Acc: {weighted_train_acc:.4f}")
        print(f"  [Server Eval R{r}] Val Loss  : {val_metrics['loss']:.4f} | Val Acc  : {val_metrics['accuracy']:.4f} | Val F1: {val_metrics['macro_f1']:.4f} | AUC: {auc_str}")
        print(f"  [Payload R{r}] Server->Clients: {s2c_bytes / (1024*1024):.2f} MB | Clients->Server: {c2s_bytes / (1024*1024):.2f} MB | Cumulative: {cumulative_bytes / (1024*1024):.2f} MB")

        # Record history
        history["round"].append(r)
        history["train_loss"].append(round(float(weighted_train_loss), 4))
        history["train_accuracy"].append(round(float(weighted_train_acc), 4))
        history["val_loss"].append(round(float(val_metrics["loss"]), 4))
        history["val_accuracy"].append(round(float(val_metrics["accuracy"]), 4))
        history["val_precision"].append(round(float(val_metrics["macro_precision"]), 4))
        history["val_recall"].append(round(float(val_metrics["macro_recall"]), 4))
        history["val_f1"].append(round(float(val_metrics["macro_f1"]), 4))
        history["val_auc"].append(val_metrics.get("auc", 0.0))
        history["active_clients_count"].append(len(hospitals))
        history["bytes_server_to_client"].append(s2c_bytes)
        history["bytes_client_to_server"].append(c2s_bytes)
        history["bytes_round_total"].append(round_bytes)
        history["cumulative_bytes"].append(cumulative_bytes)

    if last_val_metrics:
        history["confusion_matrix"] = last_val_metrics.get("confusion_matrix")

    total_sim_time = time.time() - start_sim_time
    history["total_simulation_time_seconds"] = round(total_sim_time, 2)

    # Save Strategy Checkpoint
    ckpt_path = os.path.join("checkpoints", checkpoint_name)
    torch.save(global_model.state_dict(), ckpt_path)
    print(f"[Strategy Engine] Saved global checkpoint to '{ckpt_path}'")

    # Save Strategy History JSON
    hist_path = os.path.join("results", history_name)
    with open(hist_path, "w") as f:
        json.dump(history, f, indent=2)
    print(f"[Strategy Engine] Saved FL history to '{hist_path}'")

    return history, ckpt_path
