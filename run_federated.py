"""
Master Federated Learning Multiprocess Runner.
Launches the Flower FL Server and 4 Virtual Hospital Clients (Hospital A, B, C, D) simultaneously.
"""

import os
import sys
import time
import subprocess
import argparse

def run_federated_pipeline(
    strategy="fedprox",
    model_type="lightweight",
    rounds=2,
    proximal_mu=0.1,
    distribution="moderate",
    dp_enabled=True,
    mode="test"
):
    print("=" * 70)
    print("FEDERATED LEARNING PIPELINE EXECUTION")
    print("=" * 70)
    print(f"  Mode             : {mode.upper()}")
    print(f"  Strategy         : {strategy.upper()}")
    print(f"  Model            : {model_type.upper()}")
    print(f"  Rounds           : {rounds}")
    print(f"  Proximal Mu (mu) : {proximal_mu}")
    print(f"  Distribution     : {distribution.upper()}")
    print(f"  Diff. Privacy    : {dp_enabled}")
    print("=" * 70 + "\n")
    
    python_exe = sys.executable

    # 1. Ensure hospital data folders exist
    if not os.path.exists("dataset/hospital_A/metadata.csv"):
        print("[Setup] Hospital datasets missing. Preparing synthetic data & non-IID split...")
        subprocess.run([python_exe, "-u", "validate_dataset.py", "--mode", mode], check=True)
        subprocess.run([python_exe, "-u", "split_dataset.py", "--distribution", distribution, "--mode", mode], check=True)

    env = {**os.environ, "PYTHONPATH": "."}

    # 2. Start Flower Server process
    server_cmd = [
        python_exe, "-u", "server/server.py",
        "--strategy", strategy,
        "--rounds", str(rounds),
        "--min-clients", "4",
        "--proximal-mu", str(proximal_mu),
        "--model-type", model_type
    ]
    
    print("[FL Runner] Launching Flower FL Server process...")
    server_proc = subprocess.Popen(server_cmd, env=env)
    time.sleep(3) # Give server time to bind socket

    # 3. Launch 4 Client processes
    hospitals = ["A", "B", "C", "D"]
    client_procs = []
    
    dp_flag = ["--dp"] if dp_enabled else []
    
    for h in hospitals:
        client_script = f"clients/client_{h}.py"
        client_cmd = [
            python_exe, "-u", client_script,
            "--data-dir", f"dataset/hospital_{h}",
            "--model-type", model_type,
            "--proximal-mu", str(proximal_mu)
        ] + dp_flag
        
        print(f"[FL Runner] Launching Client Process: Hospital {h}...")
        p = subprocess.Popen(client_cmd, env=env)
        client_procs.append(p)
        time.sleep(0.5)

    # 4. Wait for all processes to complete
    print("\n[*] All 4 Hospital Clients connected. FL training in progress...\n")
    for p in client_procs:
        p.wait()
        
    server_proc.wait()
    
    print("\n" + "=" * 70)
    print("FEDERATED TRAINING PIPELINE COMPLETED SUCCESSFULLY!")
    print("Checkpoints saved in 'checkpoints/' and metrics in 'results/'")
    print("=" * 70 + "\n")

def main():
    parser = argparse.ArgumentParser(description="Master FL Runner")
    parser.add_argument("--mode", type=str, default="test", choices=["test", "full"], help="Mode (test=fast 2 rounds, full=5+ rounds)")
    parser.add_argument("--strategy", type=str, default="fedprox", choices=["fedavg", "fedprox"], help="FL strategy")
    parser.add_argument("--model", type=str, default="lightweight", choices=["lightweight", "baseline"], help="Model architecture")
    parser.add_argument("--rounds", type=int, default=None, help="Number of rounds (default: 2 for test, 5 for full)")
    parser.add_argument("--proximal-mu", type=float, default=0.1, help="FedProx mu parameter")
    parser.add_argument("--distribution", type=str, default="moderate", choices=["iid", "mild", "moderate", "strong"], help="Non-IID distribution")
    parser.add_argument("--no-dp", action="store_true", help="Disable Differential Privacy")
    args = parser.parse_args()

    r = args.rounds if args.rounds is not None else (2 if args.mode == "test" else 5)
    dp_status = not args.no_dp

    run_federated_pipeline(
        strategy=args.strategy,
        model_type=args.model,
        rounds=r,
        proximal_mu=args.proximal_mu,
        distribution=args.distribution,
        dp_enabled=dp_status,
        mode=args.mode
    )

if __name__ == "__main__":
    main()
