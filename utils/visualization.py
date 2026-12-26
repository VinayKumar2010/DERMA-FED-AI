"""
Visualization Utility Engine for Generating Research Plots and Charts.
Plots training curves, multi-experiment comparison bar charts, confusion matrices,
XAI heatmaps, client-wise class distribution charts, and communication cost charts.
"""

import os
import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np
import pandas as pd

CLASS_NAMES = ["MEL", "NV", "BCC", "AKIEC", "BKL", "DF", "VASC"]

def plot_local_training_curves(history: dict, title: str = "Local Model Training Curves", save_path: str = "results/local_training_curves.png"):
    """
    Plots Loss & Accuracy curves vs Epochs for local single-client training.
    """
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.5))

    epochs = history.get("epoch", list(range(1, len(history.get("train_loss", [])) + 1)))

    if "train_loss" in history:
        ax1.plot(epochs, history["train_loss"], 'o-', label="Train Loss", color="#dc2626", linewidth=2)
    if "val_loss" in history:
        ax1.plot(epochs, history["val_loss"], 's--', label="Val Loss", color="#ea580c", linewidth=2)
    ax1.set_title(f"{title} - Loss", fontsize=12, fontweight="bold")
    ax1.set_xlabel("Epoch", fontsize=11)
    ax1.set_ylabel("Cross Entropy Loss", fontsize=11)
    ax1.grid(True, linestyle="--", alpha=0.5)
    ax1.legend()

    if "train_accuracy" in history:
        ax2.plot(epochs, history["train_accuracy"], 'o-', label="Train Accuracy", color="#2563eb", linewidth=2)
    if "val_accuracy" in history:
        ax2.plot(epochs, history["val_accuracy"], 's--', label="Val Accuracy", color="#16a34a", linewidth=2)
    ax2.set_title(f"{title} - Accuracy", fontsize=12, fontweight="bold")
    ax2.set_xlabel("Epoch", fontsize=11)
    ax2.set_ylabel("Accuracy", fontsize=11)
    ax2.grid(True, linestyle="--", alpha=0.5)
    ax2.legend()

    plt.tight_layout()
    if save_path:
        os.makedirs(os.path.dirname(save_path), exist_ok=True)
        plt.savefig(save_path, dpi=300)
        print(f"[Plot Engine] Saved local training curves to '{save_path}'")
    plt.close(fig)
    return save_path

def plot_training_curves(history: dict, title: str = "FL Training Curves"):
    """
    Returns a Matplotlib figure of round-by-round Loss and Accuracy curves for Streamlit display.
    """
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(10, 4))
    rounds = history.get("round", list(range(1, len(history.get("val_loss", [])) + 1)))

    if "train_loss" in history and len(history["train_loss"]) > 0:
        ax1.plot(rounds, history["train_loss"], 'o-', label="Train Loss", color="#dc2626")
    if "val_loss" in history and len(history["val_loss"]) > 0:
        ax1.plot(rounds, history["val_loss"], 's--', label="Val Loss", color="#ea580c")
    ax1.set_title(f"{title} - Loss", fontsize=11, fontweight="bold")
    ax1.set_xlabel("Round", fontsize=10)
    ax1.set_ylabel("Loss", fontsize=10)
    ax1.grid(True, linestyle="--", alpha=0.5)
    ax1.legend()

    if "train_accuracy" in history and len(history["train_accuracy"]) > 0:
        ax2.plot(rounds, history["train_accuracy"], 'o-', label="Train Acc", color="#2563eb")
    if "val_accuracy" in history and len(history["val_accuracy"]) > 0:
        ax2.plot(rounds, history["val_accuracy"], 's--', label="Val Acc", color="#16a34a")
    ax2.set_title(f"{title} - Accuracy", fontsize=11, fontweight="bold")
    ax2.set_xlabel("Round", fontsize=10)
    ax2.set_ylabel("Accuracy", fontsize=10)
    ax2.grid(True, linestyle="--", alpha=0.5)
    ax2.legend()

    plt.tight_layout()
    return fig


def plot_client_class_distribution(distribution_report: dict, title: str = "Client Class Distribution", save_path: str = "results/client_distribution_plot.png"):
    """
    Plots grouped bar chart of skin lesion class distribution across Virtual Hospital clients.
    """
    hospitals = list(distribution_report.keys())
    num_hospitals = len(hospitals)
    num_classes = len(CLASS_NAMES)

    matrix = np.zeros((num_hospitals, num_classes), dtype=int)
    for i, h in enumerate(hospitals):
        cb = distribution_report[h].get("class_breakdown", {})
        for j, cls in enumerate(CLASS_NAMES):
            matrix[i, j] = cb.get(cls, {}).get("count", 0)

    fig, ax = plt.subplots(figsize=(10, 5.5))
    x = np.arange(num_classes)
    width = 0.18

    hospital_labels = [h.replace("_", " ").title() for h in hospitals]
    colors = ["#2563eb", "#16a34a", "#dc2626", "#9333ea"]

    for i in range(num_hospitals):
        offset = (i - (num_hospitals - 1) / 2) * width
        bars = ax.bar(x + offset, matrix[i], width, label=hospital_labels[i], color=colors[i % len(colors)], edgecolor="black", linewidth=0.8)

    ax.set_title(title, fontsize=13, fontweight="bold", pad=12)
    ax.set_xlabel("Skin Lesion Class", fontsize=11, fontweight="bold")
    ax.set_ylabel("Number of Training Images", fontsize=11, fontweight="bold")
    ax.set_xticks(x)
    ax.set_xticklabels(CLASS_NAMES, fontsize=10)
    ax.legend(title="Virtual Hospital", fontsize=10)
    ax.grid(axis="y", linestyle="--", alpha=0.5)

    plt.tight_layout()
    if save_path:
        os.makedirs(os.path.dirname(save_path), exist_ok=True)
        plt.savefig(save_path, dpi=300)
        print(f"[Plot Engine] Client distribution chart saved to '{save_path}'")
    plt.close(fig)
    return save_path

def plot_multi_experiment_curves(experiments_history: dict, save_path_prefix: str = "results/exp"):
    """
    Plots round-by-round Loss, Accuracy, and F1 comparison curves across Experiments 1-4.
    """
    colors = ["#dc2626", "#2563eb", "#16a34a", "#9333ea"]

    # 1. Loss Plot
    fig1, ax1 = plt.subplots(figsize=(8, 5))
    for i, (name, hist) in enumerate(experiments_history.items()):
        rounds = hist.get("round", list(range(1, len(hist.get("val_loss", [])) + 1)))
        ax1.plot(rounds, hist.get("val_loss", []), 'o-', label=name, color=colors[i % len(colors)], linewidth=2)
    ax1.set_title("Validation Loss vs Federated Round", fontsize=13, fontweight="bold", pad=12)
    ax1.set_xlabel("Federated Round", fontsize=11)
    ax1.set_ylabel("Validation Loss", fontsize=11)
    ax1.grid(True, linestyle="--", alpha=0.5)
    ax1.legend()
    plt.tight_layout()
    loss_path = f"{save_path_prefix}_loss_curves.png"
    plt.savefig(loss_path, dpi=300)
    plt.close(fig1)

    # 2. Accuracy Plot
    fig2, ax2 = plt.subplots(figsize=(8, 5))
    for i, (name, hist) in enumerate(experiments_history.items()):
        rounds = hist.get("round", list(range(1, len(hist.get("val_accuracy", [])) + 1)))
        ax2.plot(rounds, hist.get("val_accuracy", []), 's--', label=name, color=colors[i % len(colors)], linewidth=2)
    ax2.set_title("Validation Accuracy vs Federated Round", fontsize=13, fontweight="bold", pad=12)
    ax2.set_xlabel("Federated Round", fontsize=11)
    ax2.set_ylabel("Validation Accuracy", fontsize=11)
    ax2.grid(True, linestyle="--", alpha=0.5)
    ax2.legend()
    plt.tight_layout()
    acc_path = f"{save_path_prefix}_accuracy_curves.png"
    plt.savefig(acc_path, dpi=300)
    plt.close(fig2)

    # 3. F1 Plot
    fig3, ax3 = plt.subplots(figsize=(8, 5))
    for i, (name, hist) in enumerate(experiments_history.items()):
        rounds = hist.get("round", list(range(1, len(hist.get("val_f1", [])) + 1)))
        ax3.plot(rounds, hist.get("val_f1", []), '^-.', label=name, color=colors[i % len(colors)], linewidth=2)
    ax3.set_title("Validation Macro F1 vs Federated Round", fontsize=13, fontweight="bold", pad=12)
    ax3.set_xlabel("Federated Round", fontsize=11)
    ax3.set_ylabel("Macro F1-Score", fontsize=11)
    ax3.grid(True, linestyle="--", alpha=0.5)
    ax3.legend()
    plt.tight_layout()
    f1_path = f"{save_path_prefix}_f1_curves.png"
    plt.savefig(f1_path, dpi=300)
    plt.close(fig3)

    print(f"[Plot Engine] Saved multi-experiment curves ({loss_path}, {acc_path}, {f1_path})")

def plot_experiment_comparison_bars(df_summary: pd.DataFrame, save_path: str = "results/exp_comparison_bar.png"):
    """
    Plots comparative bar chart of Accuracy, Macro F1, and Training Time across Experiments 1-4.
    """
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 5))
    exps = df_summary["Experiment"].values
    colors = ["#94a3b8", "#38bdf8", "#4ade80", "#c084fc"]

    accs = df_summary["Accuracy"].values
    bars1 = ax1.bar(exps, accs, color=colors[:len(exps)], edgecolor="black", linewidth=0.8)
    ax1.set_title("Validation Accuracy Comparison", fontsize=12, fontweight="bold")
    ax1.set_ylabel("Accuracy", fontsize=11)
    ax1.set_ylim(0, max(accs) * 1.25 if len(accs) > 0 and max(accs) > 0 else 1.0)
    ax1.grid(axis="y", linestyle="--", alpha=0.5)
    for bar in bars1:
        h = bar.get_height()
        ax1.annotate(f"{h:.4f}", xy=(bar.get_x() + bar.get_width()/2, h), xytext=(0, 4),
                     textcoords="offset points", ha="center", va="bottom", fontweight="bold")

    times = df_summary["Training Time (s)"].values
    bars2 = ax2.bar(exps, times, color=colors[:len(exps)], edgecolor="black", linewidth=0.8)
    ax2.set_title("Total Training Execution Time (s)", fontsize=12, fontweight="bold")
    ax2.set_ylabel("Time (seconds)", fontsize=11)
    ax2.set_ylim(0, max(times) * 1.25 if len(times) > 0 and max(times) > 0 else 10.0)
    ax2.grid(axis="y", linestyle="--", alpha=0.5)
    for bar in bars2:
        h = bar.get_height()
        ax2.annotate(f"{h:.1f}s", xy=(bar.get_x() + bar.get_width()/2, h), xytext=(0, 4),
                     textcoords="offset points", ha="center", va="bottom", fontweight="bold")

    plt.setp(ax1.get_xticklabels(), rotation=15, ha="right")
    plt.setp(ax2.get_xticklabels(), rotation=15, ha="right")
    plt.tight_layout()

    if save_path:
        os.makedirs(os.path.dirname(save_path), exist_ok=True)
        plt.savefig(save_path, dpi=300)
        print(f"[Plot Engine] Saved experiment comparison bar chart to '{save_path}'")
    plt.close(fig)
    return save_path

def plot_communication_comparison(df_summary: pd.DataFrame, save_path: str = "results/exp_communication_comparison.png"):
    """
    Plots cumulative communication payload comparison across experiments.
    """
    fig, ax = plt.subplots(figsize=(8, 4.5))
    exps = df_summary["Experiment"].values
    payloads = df_summary["Comm Payload (MB)"].values
    colors = ["#ef4444", "#3b82f6", "#10b981", "#8b5cf6"]

    bars = ax.bar(exps, payloads, color=colors[:len(exps)], width=0.5, edgecolor="black", linewidth=0.8)
    ax.set_title("Approximate Communication Payload (MB)", fontsize=12, fontweight="bold", pad=12)
    ax.set_ylabel("Payload Size (MB)", fontsize=11)
    ax.set_ylim(0, max(payloads) * 1.25 if len(payloads) > 0 and max(payloads) > 0 else 10.0)
    ax.grid(axis="y", linestyle="--", alpha=0.5)

    for bar in bars:
        h = bar.get_height()
        ax.annotate(f"{h:.2f} MB", xy=(bar.get_x() + bar.get_width()/2, h), xytext=(0, 4),
                     textcoords="offset points", ha="center", va="bottom", fontweight="bold")

    plt.xticks(rotation=15, ha="right")
    plt.tight_layout()
    if save_path:
        os.makedirs(os.path.dirname(save_path), exist_ok=True)
        plt.savefig(save_path, dpi=300)
        print(f"[Plot Engine] Saved communication payload chart to '{save_path}'")
    plt.close(fig)
    return save_path

def plot_confusion_matrices_grid(matrices_dict: dict, save_path: str = "results/exp_confusion_matrices.png"):
    """
    Plots grid of 7x7 confusion matrices for Experiments 1-4.
    """
    n = len(matrices_dict)
    fig, axes = plt.subplots(1, n, figsize=(4.5 * n, 4))
    if n == 1:
        axes = [axes]

    for ax, (title, cm_data) in zip(axes, matrices_dict.items()):
        cm = np.array(cm_data)
        sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", xticklabels=CLASS_NAMES, yticklabels=CLASS_NAMES, ax=ax, cbar=False)
        ax.set_title(title, fontsize=10, fontweight="bold")
        ax.set_xlabel("Predicted", fontsize=9)
        ax.set_ylabel("True", fontsize=9)

    plt.tight_layout()
    if save_path:
        os.makedirs(os.path.dirname(save_path), exist_ok=True)
        plt.savefig(save_path, dpi=300)
        print(f"[Plot Engine] Saved confusion matrices grid to '{save_path}'")
    plt.close(fig)
    return save_path

def plot_experiment_comparison(df_summary, metric="Accuracy", save_path=None):
    return plot_experiment_comparison_bars(df_summary, save_path=save_path or "results/experiment_comparison.png")
