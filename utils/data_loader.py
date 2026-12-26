"""
Robust Data Loader for HAM10000 Skin Lesion Dataset.
Handles metadata-based and directory-based data loading with split filtering
(train/val/test) and error resilience for missing/corrupt files.
Importing central deterministic mappings from utils.constants.
"""

import os
import pandas as pd
from PIL import Image
import torch
from torch.utils.data import Dataset, DataLoader
from utils.constants import (
    CLASS_NAMES,
    LABEL_MAPPING as CLASS_TO_IDX,
    INDEX_TO_LABEL as IDX_TO_CLASS,
    FULL_CLASS_NAMES
)
from utils.ham10000_dataset import HAM10000Dataset, get_ham10000_dataloader

# SkinCancerDataset is an alias wrapper around HAM10000Dataset for complete backward compatibility
class SkinCancerDataset(HAM10000Dataset):
    pass

def get_dataloader(data_source, split=None, batch_size=32, shuffle=True, num_workers=0, is_training=True):
    return get_ham10000_dataloader(
        data_source=data_source,
        split=split,
        batch_size=batch_size,
        shuffle=shuffle,
        num_workers=num_workers,
        is_training=is_training
    )
