"""
Base Flower Client Implementation for Hospital Nodes.
Encapsulates local dataset loading, global parameter retrieval, local FedProx training,
local evaluation, differential privacy protection, and parameter serialization.
"""

import os
import sys
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from collections import OrderedDict
import torch
import flwr as fl

from models.lightweight_vit import get_lightweight_vit
from models.baseline_vit import get_baseline_vit
from utils.data_loader import get_dataloader, SkinCancerDataset
from utils.trainer import LocalTrainer
from utils.differential_privacy import apply_differential_privacy_to_weights

class HospitalFlowerClient(fl.client.NumPyClient):
    """
    Flower NumPyClient representing a Virtual Hospital Client.
    """
    def __init__(
        self,
        client_id: str,
        data_dir: str,
        model_type: str = "lightweight",
        batch_size: int = 32,
        learning_rate: float = 0.001,
        proximal_mu: float = 0.1,
        dp_enabled: bool = True,
        clip_norm: float = 1.0,
        noise_multiplier: float = 0.01
    ):
        self.client_id = client_id
        self.data_dir = data_dir
        self.model_type = model_type
        self.batch_size = batch_size
        self.learning_rate = learning_rate
        self.proximal_mu = proximal_mu
        self.dp_enabled = dp_enabled
        self.clip_norm = clip_norm
        self.noise_multiplier = noise_multiplier
        
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        
        # Instantiate model architecture
        if model_type.lower() == "baseline":
            self.model = get_baseline_vit(num_classes=7).to(self.device)
        else:
            self.model = get_lightweight_vit(num_classes=7).to(self.device)
            
        self.trainer = LocalTrainer(self.model, device=self.device, learning_rate=self.learning_rate)
        
        # Load ONLY local hospital images
        self.train_loader = get_dataloader(self.data_dir, batch_size=self.batch_size, is_training=True)
        self.val_loader = get_dataloader(self.data_dir, batch_size=self.batch_size, is_training=False)

    def get_parameters(self, config):
        """Returns model weights as a list of NumPy ndarrays."""
        return [val.cpu().numpy() for _, val in self.model.state_dict().items()]

    def set_parameters(self, parameters):
        """Sets global model weights from list of NumPy ndarrays."""
        params_dict = zip(self.model.state_dict().keys(), parameters)
        state_dict = OrderedDict({k: torch.tensor(v).to(self.device) for k, v in params_dict})
        self.model.load_state_dict(state_dict, strict=True)
        return state_dict

    def fit(self, parameters, config):
        """
        Local Training fit step.
        """
        global_state_dict = self.set_parameters(parameters)
        
        epochs = config.get("local_epochs", 1)
        prox_mu = config.get("proximal_mu", self.proximal_mu)
        
        # Local training loop
        epoch_metrics = {}
        for epoch in range(epochs):
            epoch_metrics = self.trainer.train_epoch(
                dataloader=self.train_loader,
                global_model_params=global_state_dict,
                proximal_mu=prox_mu
            )

        # Differential Privacy protection on parameter updates
        current_state_dict = self.model.state_dict()
        if self.dp_enabled:
            # Compute update difference: delta = w_local - w_global
            deltas = {k: current_state_dict[k] - global_state_dict[k] for k in current_state_dict.keys()}
            
            dp_deltas, dp_metrics = apply_differential_privacy_to_weights(
                deltas,
                clip_norm=self.clip_norm,
                noise_multiplier=self.noise_multiplier
            )
            # Reconstruct protected local parameters: w_protected = w_global + dp_delta
            protected_state_dict = OrderedDict({
                k: global_state_dict[k] + dp_deltas[k] for k in global_state_dict.keys()
            })
            self.model.load_state_dict(protected_state_dict)

        updated_params = self.get_parameters(config={})
        num_samples = len(self.train_loader.dataset)
        
        metrics = {
            "accuracy": float(epoch_metrics.get("accuracy", 0.0)),
            "loss": float(epoch_metrics.get("loss", 0.0)),
            "macro_f1": float(epoch_metrics.get("macro_f1", 0.0)),
            "client_id": self.client_id
        }
        
        return updated_params, num_samples, metrics

    def evaluate(self, parameters, config):
        """
        Local Evaluation step.
        """
        self.set_parameters(parameters)
        val_metrics = self.trainer.evaluate(self.val_loader)
        num_samples = len(self.val_loader.dataset)
        
        metrics = {
            "accuracy": float(val_metrics.get("accuracy", 0.0)),
            "macro_f1": float(val_metrics.get("macro_f1", 0.0)),
            "macro_precision": float(val_metrics.get("macro_precision", 0.0)),
            "macro_recall": float(val_metrics.get("macro_recall", 0.0)),
            "auc": float(val_metrics.get("auc", 0.0)),
            "client_id": self.client_id
        }
        
        return float(val_metrics["loss"]), num_samples, metrics
