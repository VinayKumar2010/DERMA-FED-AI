"""
Metadata-based PyTorch Dataset Loader for Real HAM10000 Dataset.
Handles metadata loading, image path mapping, RGB conversion, 224x224 resizing,
ImageNet normalization, deterministic 7-class indexing, and train/val/test split filtering.
"""

import os
import pandas as pd
from PIL import Image
import torch
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms

from utils.constants import LABEL_MAPPING, CLASS_NAMES, IMAGE_SIZE
from utils.preprocessing import get_transforms
from validate_ham10000 import resolve_ham10000_dataset_root, find_image_file

class HAM10000Dataset(Dataset):
    """
    PyTorch Dataset for HAM10000 Dermoscopy Skin Lesion Images.
    Supports initializing from DataFrame or dataset directory path,
    with deterministic split filtering ('train', 'val', 'test').
    """
    def __init__(self, data_source=None, split=None, transform=None, is_training=True):
        """
        Args:
            data_source: pandas DataFrame OR directory string.
            split: Optional string ('train', 'val', 'test').
            transform: Custom PyTorch transform pipeline.
            is_training: Boolean flag for data augmentations.
        """
        self.transform = transform if transform is not None else get_transforms(image_size=IMAGE_SIZE, is_training=is_training)
        self.samples = []

        df = None
        dataset_root = None

        if isinstance(data_source, pd.DataFrame):
            df = data_source.copy()
            dataset_root = resolve_ham10000_dataset_root()
        elif isinstance(data_source, str) and os.path.isdir(data_source):
            dataset_root = data_source
            meta_candidates = [
                os.path.join(data_source, "HAM10000_metadata.csv"),
                os.path.join(data_source, "metadata.csv")
            ]
            for m_path in meta_candidates:
                if os.path.exists(m_path):
                    df = pd.read_csv(m_path)
                    break

            if df is None:
                # Direct subfolder loading (dx subdirectories e.g., hospital_A/MEL/...)
                for dx, idx in LABEL_MAPPING.items():
                    class_dir = os.path.join(data_source, dx)
                    if os.path.exists(class_dir):
                        for fname in os.listdir(class_dir):
                            if fname.lower().endswith(('.png', '.jpg', '.jpeg')):
                                fpath = os.path.join(class_dir, fname)
                                self.samples.append((fpath, idx))

        if df is None and self.samples == []:
            # Default fallback to dataset root metadata
            dataset_root = resolve_ham10000_dataset_root(data_source if isinstance(data_source, str) else None)
            csv_path = os.path.join(dataset_root, "HAM10000_metadata.csv")
            if os.path.exists(csv_path):
                df = pd.read_csv(csv_path)

        if df is not None:
            # Filter by split if column exists
            if split is not None and 'split' in df.columns:
                df = df[df['split'].astype(str).str.lower() == str(split).lower()].reset_index(drop=True)

            # Build fast lookup map for image files
            image_location_map = {}
            search_roots = [dataset_root, resolve_ham10000_dataset_root()] if dataset_root else [resolve_ham10000_dataset_root()]
            for root_dir in search_roots:
                if not root_dir or not os.path.exists(root_dir):
                    continue
                for sub in ["HAM10000_images_part_1", "HAM10000_images_part_2", "images", ""]:
                    sub_dir = os.path.join(root_dir, sub)
                    if os.path.exists(sub_dir) and os.path.isdir(sub_dir):
                        for fname in os.listdir(sub_dir):
                            if fname.lower().endswith(('.jpg', '.jpeg', '.png')):
                                stem = os.path.splitext(fname)[0]
                                if stem not in image_location_map:
                                    image_location_map[stem] = os.path.join(sub_dir, fname)

            for _, row in df.iterrows():
                dx = str(row.get('dx', '')).upper()
                if dx not in LABEL_MAPPING:
                    continue

                label_idx = LABEL_MAPPING[dx]
                path = None

                # Fast lookup by image_id first
                if 'image_id' in row:
                    img_id = str(row['image_id'])
                    path = image_location_map.get(img_id)

                # Fallback to path columns if image_id not found
                if not path:
                    for col in ['hospital_image_path', 'verified_image_path', 'image_path']:
                        if col in row and pd.notna(row[col]):
                            candidate = str(row[col])
                            if candidate != 'nan' and os.path.exists(candidate):
                                path = candidate
                                break

                if path:
                    self.samples.append((path, label_idx))

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        path, label = self.samples[idx]
        try:
            img = Image.open(path).convert("RGB")
            if self.transform:
                img_tensor = self.transform(img)
            return img_tensor, label, path
        except Exception as e:
            print(f"[Warning] Error loading image '{path}': {e}")
            dummy_tensor = torch.zeros(3, IMAGE_SIZE[0], IMAGE_SIZE[1])
            return dummy_tensor, label, path

def get_ham10000_dataloader(data_source=None, split=None, batch_size=32, shuffle=True, num_workers=0, is_training=True):
    """
    Factory function to build DataLoader for HAM10000Dataset.
    """
    dataset = HAM10000Dataset(data_source=data_source, split=split, is_training=is_training)
    return DataLoader(dataset, batch_size=batch_size, shuffle=shuffle, num_workers=num_workers)
