"""
Virtual Hospital A Client Script.
"""

import argparse
import flwr as fl
from clients.client_base import HospitalFlowerClient

def main():
    parser = argparse.ArgumentParser(description="Hospital A FL Client")
    parser.add_argument("--server-address", type=str, default="127.0.0.1:8080", help="FL Server Address")
    parser.add_argument("--data-dir", type=str, default="dataset/hospital_A", help="Path to local data folder")
    parser.add_argument("--model-type", type=str, default="lightweight", choices=["lightweight", "baseline"], help="Model type")
    parser.add_argument("--batch-size", type=int, default=32, help="Batch size")
    parser.add_argument("--lr", type=float, default=0.001, help="Learning rate")
    parser.add_argument("--proximal-mu", type=float, default=0.1, help="FedProx mu")
    parser.add_argument("--dp", action="store_true", default=True, help="Enable Differential Privacy")
    args = parser.parse_args()

    client = HospitalFlowerClient(
        client_id="Hospital_A",
        data_dir=args.data_dir,
        model_type=args.model_type,
        batch_size=args.batch_size,
        learning_rate=args.lr,
        proximal_mu=args.proximal_mu,
        dp_enabled=args.dp
    )
    
    print(f"[*] Starting Hospital A FL Client connecting to {args.server_address}...")
    fl.client.start_numpy_client(server_address=args.server_address, client=client)

if __name__ == "__main__":
    main()
