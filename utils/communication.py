"""
Communication Overhead Tracking Utility.
Calculates and formats parameter payload sizes and network transmission bytes transferred during FL rounds.
"""

def format_bytes(bytes_count: int or float) -> str:
    """Formats byte counts into human readable strings (Bytes, KB, MB, GB)."""
    if bytes_count < 1024:
        return f"{bytes_count} Bytes"
    elif bytes_count < 1024 * 1024:
        return f"{bytes_count / 1024:.2f} KB"
    elif bytes_count < 1024 * 1024 * 1024:
        return f"{bytes_count / (1024 * 1024):.2f} MB"
    else:
        return f"{bytes_count / (1024 * 1024 * 1024):.2f} GB"

def calculate_model_comm_cost(num_params: int, num_clients: int = 4, num_rounds: int = 5, bytes_per_param: int = 4) -> dict:
    """
    Computes theoretical communication cost for global model distribution and local client upload.
    Each round: Server sends global model to N clients (N * size), N clients send updates to Server (N * size).
    Total per round = 2 * N * model_size_bytes.
    """
    single_model_bytes = num_params * bytes_per_param
    per_round_bytes = 2 * num_clients * single_model_bytes
    total_bytes = per_round_bytes * num_rounds
    
    return {
        "num_params": num_params,
        "single_model_mb": round(single_model_bytes / (1024 * 1024), 2),
        "per_round_mb": round(per_round_bytes / (1024 * 1024), 2),
        "total_mb": round(total_bytes / (1024 * 1024), 2),
        "formatted_total": format_bytes(total_bytes)
    }
