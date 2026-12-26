"""
Federated Learning Central Server.
Manages 4 Virtual Hospital Clients, orchestrates global rounds, handles strategy selection (FedAvg / FedProx),
aggregates model updates, and saves global model checkpoints.
"""

import os
import sys
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
import argparse
import flwr as fl
from server.strategies import CustomFedProxStrategy

def start_server(
    strategy_name: str = "fedprox",
    rounds: int = 5,
    min_clients: int = 4,
    proximal_mu: float = 0.1,
    model_type: str = "lightweight",
    server_address: str = "0.0.0.0:8080"
):
    print("=" * 65)
    print("STARTING FLOWER FEDERATED LEARNING SERVER")
    print("=" * 65)
    print(f"  Strategy         : {strategy_name.upper()}")
    print(f"  Model Architecture: {model_type.upper()}")
    print(f"  Rounds           : {rounds}")
    print(f"  Min Clients      : {min_clients}")
    print(f"  Proximal Mu (mu)  : {proximal_mu if strategy_name == 'fedprox' else 0.0}")
    print(f"  Server Address   : {server_address}")
    print("=" * 65 + "\n")
    
    # Configure custom strategy
    actual_mu = proximal_mu if strategy_name.lower() == "fedprox" else 0.0
    
    strategy = CustomFedProxStrategy(
        strategy_name=strategy_name.lower(),
        model_type=model_type,
        proximal_mu=actual_mu,
        fraction_fit=1.0,
        fraction_evaluate=1.0,
        min_fit_clients=min_clients,
        min_evaluate_clients=min_clients,
        min_available_clients=min_clients,
        on_fit_config_fn=lambda server_round: {
            "local_epochs": 1,
            "proximal_mu": actual_mu
        }
    )
    
    fl.server.start_server(
        server_address=server_address,
        config=fl.server.ServerConfig(num_rounds=rounds),
        strategy=strategy
    )

def main():
    parser = argparse.ArgumentParser(description="Flower FL Central Server")
    parser.add_argument("--strategy", type=str, default="fedprox", choices=["fedavg", "fedprox"], help="Federated strategy")
    parser.add_argument("--rounds", type=int, default=5, help="Number of FL rounds")
    parser.add_argument("--min-clients", type=int, default=4, help="Minimum connected clients required")
    parser.add_argument("--proximal-mu", type=float, default=0.1, help="FedProx proximal coefficient mu")
    parser.add_argument("--model-type", type=str, default="lightweight", choices=["lightweight", "baseline"], help="Model type")
    parser.add_argument("--server-address", type=str, default="0.0.0.0:8080", help="Server address")
    args = parser.parse_args()

    start_server(
        strategy_name=args.strategy,
        rounds=args.rounds,
        min_clients=args.min_clients,
        proximal_mu=args.proximal_mu,
        model_type=args.model_type,
        server_address=args.server_address
    )

if __name__ == "__main__":
    main()
