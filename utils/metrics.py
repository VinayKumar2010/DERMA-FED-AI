"""
Metrics Utility Module for Computing Classification Performance:
Accuracy, Macro/Weighted Precision, Recall, F1-Score, Multi-Class AUC, and Confusion Matrix.
"""

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    precision_recall_fscore_support,
    confusion_matrix,
    roc_auc_score
)

CLASS_NAMES = ["MEL", "NV", "BCC", "AKIEC", "BKL", "DF", "VASC"]

def compute_classification_metrics(y_true, y_pred, probs=None):
    """
    Computes complete classification evaluation metrics.
    
    Args:
        y_true: Ground truth integer class labels list/array.
        y_pred: Predicted integer class labels list/array.
        probs: (Optional) Class probability distribution array of shape (N, 7).
        
    Returns:
        Dict containing accuracy, precision, recall, f1, auc, and confusion matrix.
    """
    y_true = np.array(y_true)
    y_pred = np.array(y_pred)

    if len(y_true) == 0:
        return {
            "accuracy": 0.0,
            "macro_precision": 0.0,
            "macro_recall": 0.0,
            "macro_f1": 0.0,
            "weighted_f1": 0.0,
            "auc": 0.0,
            "confusion_matrix": np.zeros((7, 7), dtype=int).tolist()
        }

    acc = accuracy_score(y_true, y_pred)
    
    macro_prec, macro_rec, macro_f1, _ = precision_recall_fscore_support(
        y_true, y_pred, average="macro", zero_division=0
    )
    weighted_prec, weighted_rec, weighted_f1, _ = precision_recall_fscore_support(
        y_true, y_pred, average="weighted", zero_division=0
    )
    
    cm = confusion_matrix(y_true, y_pred, labels=list(range(7)))

    auc_score = 0.0
    if probs is not None and len(np.unique(y_true)) > 1:
        try:
            auc_score = roc_auc_score(y_true, probs, multi_class="ovr", average="macro")
        except Exception:
            auc_score = 0.0

    return {
        "accuracy": round(float(acc), 4),
        "macro_precision": round(float(macro_prec), 4),
        "macro_recall": round(float(macro_rec), 4),
        "macro_f1": round(float(macro_f1), 4),
        "weighted_precision": round(float(weighted_prec), 4),
        "weighted_recall": round(float(weighted_rec), 4),
        "weighted_f1": round(float(weighted_f1), 4),
        "auc": round(float(auc_score), 4),
        "confusion_matrix": cm.tolist()
    }
