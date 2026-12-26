"""
Data Preprocessing Pipeline for Skin Lesion Images
Handles arbitrary image resolutions, RGB conversion, aspect-preserving reflection padding,
bicubic resizing to 256x256, and [0, 1] scaling matching timm mobilevit_xs.cvnets_in1k.
"""

from __future__ import annotations

import os
from PIL import Image

# Legacy ImageNet normalization constants retained for optional rollback compatibility
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]
DEFAULT_IMAGE_SIZE = (256, 256)


def aspect_preserving_pad(pil_img):
    """
    Pads rectangular images (e.g. 600x450 dermoscopic images) symmetrically with reflection
    padding to make them square (600x600), eliminating aspect ratio distortion
    while preserving all border lesion structures without introducing black borders.
    """
    if not isinstance(pil_img, Image.Image):
        pil_img = Image.fromarray(pil_img)
    w, h = pil_img.size
    if w == h:
        return pil_img
    max_side = max(w, h)
    pad_left = (max_side - w) // 2
    pad_right = max_side - w - pad_left
    pad_top = (max_side - h) // 2
    pad_bottom = max_side - h - pad_top
    import numpy as np

    arr = np.array(pil_img)
    arr = np.pad(arr, ((pad_top, pad_bottom), (pad_left, pad_right), (0, 0)), mode='reflect')
    return Image.fromarray(arr)


class AspectPreservingResize:
    """Transform callable that pads to square via reflection then resizes with bicubic resampling."""
    def __init__(self, size=DEFAULT_IMAGE_SIZE):
        self.size = size

    def __call__(self, img):
        padded = aspect_preserving_pad(img)
        return padded.resize(self.size, Image.Resampling.BICUBIC)


def get_transforms(image_size=DEFAULT_IMAGE_SIZE, is_training=True):
    """
    Get PyTorch image transformation pipeline (256x256 bicubic with [0, 1] scaling).
    """
    from torchvision import transforms

    if is_training:
        return transforms.Compose([
            AspectPreservingResize(image_size),
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomVerticalFlip(p=0.5),
            transforms.RandomRotation(degrees=15),
            transforms.ColorJitter(brightness=0.1, contrast=0.1, saturation=0.1),
            transforms.ToTensor(),
        ])
    else:
        return transforms.Compose([
            AspectPreservingResize(image_size),
            transforms.ToTensor(),
        ])


def preprocess_single_image(image_input, image_size=DEFAULT_IMAGE_SIZE):
    """
    Preprocesses a single image (from PIL Image, file path, or bytes) for inference.

    Args:
        image_input: File path (str), PIL.Image, or file stream.
        image_size: Target tuple (height, width), default (256, 256).

    Returns:
        torch.Tensor of shape (1, 3, 256, 256) scaled to [0, 1],
        and the original RGB PIL Image.
    """
    if isinstance(image_input, str):
        if not os.path.exists(image_input):
            raise FileNotFoundError(f"Image file not found: {image_input}")
        img = Image.open(image_input).convert("RGB")
    elif isinstance(image_input, Image.Image):
        img = image_input.convert("RGB")
    else:
        img = Image.open(image_input).convert("RGB")

    transform_pipe = get_transforms(image_size=image_size, is_training=False)
    tensor = transform_pipe(img).unsqueeze(0)
    return tensor, img


def preprocess_uploaded_image(image_input, image_size=DEFAULT_IMAGE_SIZE):
    """
    Preprocesses an uploaded dermoscopic image identically to `preprocess_single_image`:
    RGB conversion -> aspect-preserving reflection pad -> 256x256 bicubic resize -> [0, 1] tensor.

    Returns:
        tuple: (torch.Tensor [1, 3, 256, 256], original RGB PIL.Image)
    """
    return preprocess_single_image(image_input, image_size=image_size)


def denormalize_tensor(tensor, imagenet_norm=False):
    """
    Converts model input tensor back into clamped [0, 1] RGB range for Grad-CAM visualization.
    Since the active Phase B 256_native pipeline already scales to [0, 1], imagenet_norm defaults to False.
    """
    import torch

    tensor_copy = tensor.clone().detach().cpu()
    if tensor_copy.ndim == 4:
        tensor_copy = tensor_copy.squeeze(0)

    if imagenet_norm:
        mean = torch.tensor(IMAGENET_MEAN).view(3, 1, 1)
        std = torch.tensor(IMAGENET_STD).view(3, 1, 1)
        tensor_copy = tensor_copy * std + mean

    return torch.clamp(tensor_copy, 0.0, 1.0)

