"""
Local Training and Evaluation Engine.
Supports cross-entropy loss, FedProx proximal regularization term, metrics calculation,
evaluation, single-client local training loops, and checkpoint saving.
"""

import os
import time
import copy
import json
import torch
import torch.nn as nn
import torch.optim as optim
import numpy as np
from utils.metrics import compute_classification_metrics

class LocalTrainer:
    """
    Local Client Trainer handling single-client local model training and validation.
    """
    def __init__(
        self,
        model: nn.Module,
        device: torch.device = None,
        learning_rate: float = 0.001,
        weight_decay: float = 1e-4
    ):
        self.device = device if device is not None else torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model = model.to(self.device)
        self.criterion = nn.CrossEntropyLoss()
        self.optimizer = optim.AdamW(self.model.parameters(), lr=learning_rate, weight_decay=weight_decay)

    def train_epoch(
        self,
        dataloader,
        global_model_params=None,
        proximal_mu: float = 0.0
    ):
        """
        Runs one epoch of local training.
        Supports FedProx proximal regularization penalty if proximal_mu > 0 and global_model_params provided.
        """
        self.model.train()
        total_loss = 0.0
        all_preds = []
        all_targets = []
        
        global_params_dict = None
        if proximal_mu > 0.0 and global_model_params is not None:
            global_params_dict = {
                k: p.detach().clone().to(self.device) 
                for k, p in global_model_params.items()
            }

        start_time = time.time()
        
        for images, labels, _ in dataloader:
            images = images.to(self.device)
            labels = labels.to(self.device)
            
            self.optimizer.zero_grad()
            outputs = self.model(images)
            loss = self.criterion(outputs, labels)
            
            if proximal_mu > 0.0 and global_params_dict is not None:
                proximal_term = 0.0
                for name, param in self.model.named_parameters():
                    if name in global_params_dict:
                        proximal_term += torch.sum((param - global_params_dict[name]) ** 2)
                loss += (proximal_mu / 2.0) * proximal_term

            loss.backward()
            self.optimizer.step()

            total_loss += loss.item() * images.size(0)
            preds = torch.argmax(outputs, dim=1)
            
            all_preds.extend(preds.cpu().numpy())
            all_targets.extend(labels.cpu().numpy())

        epoch_loss = total_loss / len(dataloader.dataset) if len(dataloader.dataset) > 0 else 0.0
        elapsed_time = time.time() - start_time
        
        metrics = compute_classification_metrics(all_targets, all_preds)
        metrics["loss"] = epoch_loss
        metrics["time"] = elapsed_time
        
        return metrics

    def evaluate(self, dataloader):
        """
        Evaluates the model on validation/test dataloader.
        """
        self.model.eval()
        total_loss = 0.0
        all_preds = []
        all_targets = []
        all_probs = []

        with torch.no_grad():
            for images, labels, _ in dataloader:
                images = images.to(self.device)
                labels = labels.to(self.device)
                
                outputs = self.model(images)
                loss = self.criterion(outputs, labels)
                
                probs = torch.softmax(outputs, dim=1)
                preds = torch.argmax(outputs, dim=1)

                total_loss += loss.item() * images.size(0)
                all_preds.extend(preds.cpu().numpy())
                all_targets.extend(labels.cpu().numpy())
                all_probs.extend(probs.cpu().numpy())

        eval_loss = total_loss / len(dataloader.dataset) if len(dataloader.dataset) > 0 else 0.0
        metrics = compute_classification_metrics(all_targets, all_preds, probs=np.array(all_probs))
        metrics["loss"] = eval_loss
        
        return metrics

    def run_local_training(
        self,
        train_loader,
        val_loader=None,
        epochs: int = 2,
        model_name: str = "MobileViT",
        checkpoint_filename: str = "local_training_model.pt",
        seed: int = 42
    ):
        """
        Executes multi-epoch single-client local model training.
        Tracks per-epoch loss, accuracy, precision, recall, F1, saves checkpoint, and exports metrics JSON.
        """
        torch.manual_seed(seed)
        np.random.seed(seed)
        
        os.makedirs("checkpoints", exist_ok=True)
        os.makedirs("results", exist_ok=True)
        
        history = {
            "epoch": [],
            "train_loss": [],
            "train_accuracy": [],
            "val_loss": [],
            "val_accuracy": [],
            "val_precision": [],
            "val_recall": [],
            "val_f1": []
        }
        
        start_total = time.time()
        print(f"[*] Starting Local Model Training ({model_name}) on {self.device} for {epochs} epochs...")
        
        for ep in range(1, epochs + 1):
            train_m = self.train_epoch(train_loader)
            
            val_m = {}
            if val_loader is not None:
                val_m = self.evaluate(val_loader)
                
            history["epoch"].append(ep)
            history["train_loss"].append(round(float(train_m.get("loss", 0.0)), 4))
            history["train_accuracy"].append(round(float(train_m.get("accuracy", 0.0)), 4))
            
            v_loss = round(float(val_m.get("loss", 0.0)), 4) if val_loader else 0.0
            v_acc = round(float(val_m.get("accuracy", 0.0)), 4) if val_loader else 0.0
            v_prec = round(float(val_m.get("macro_precision", 0.0)), 4) if val_loader else 0.0
            v_rec = round(float(val_m.get("macro_recall", 0.0)), 4) if val_loader else 0.0
            v_f1 = round(float(val_m.get("macro_f1", 0.0)), 4) if val_loader else 0.0
            
            history["val_loss"].append(v_loss)
            history["val_accuracy"].append(v_acc)
            history["val_precision"].append(v_prec)
            history["val_recall"].append(v_rec)
            history["val_f1"].append(v_f1)
            
            print(f"  [Epoch {ep}/{epochs}] Train Loss: {train_m['loss']:.4f} | Train Acc: {train_m['accuracy']:.4f} | Val Loss: {v_loss:.4f} | Val Acc: {v_acc:.4f} | Val F1: {v_f1:.4f}")

        total_time = time.time() - start_total
        
        ckpt_path = os.path.join("checkpoints", checkpoint_filename)
        torch.save(self.model.state_dict(), ckpt_path)
        print(f"[Trainer] Saved model checkpoint to '{ckpt_path}'")
        
        metrics_json_path = "results/local_training_metrics.json"
        summary_report = {
            "model_name": model_name,
            "device": str(self.device),
            "epochs": epochs,
            "total_training_time_seconds": round(total_time, 2),
            "final_train_loss": history["train_loss"][-1],
            "final_train_accuracy": history["train_accuracy"][-1],
            "final_val_loss": history["val_loss"][-1],
            "final_val_accuracy": history["val_accuracy"][-1],
            "final_val_f1": history["val_f1"][-1],
            "history": history
        }
        with open(metrics_json_path, "w") as f:
            json.dump(summary_report, f, indent=2)
            
        try:
            from utils.visualization import plot_local_training_curves
            plot_local_training_curves(history, title=f"{model_name} Local Training Curves", save_path="results/local_training_curves.png")
        except Exception as e:
            print(f"[Warning] Could not plot local training curves: {e}")

        return summary_report, ckpt_path
