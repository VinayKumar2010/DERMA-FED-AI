"""
Central Constants and Deterministic Label Mappings for HAM10000 Dataset.
Ensures unified class ordering across dataset loader, federated training, evaluation, and Streamlit inference.
"""

# Fixed deterministic label mapping
# MEL   -> 0
# NV    -> 1
# BCC   -> 2
# AKIEC -> 3
# BKL   -> 4
# DF    -> 5
# VASC  -> 6

CLASS_NAMES = ["MEL", "NV", "BCC", "AKIEC", "BKL", "DF", "VASC"]

LABEL_MAPPING = {
    "MEL": 0,
    "NV": 1,
    "BCC": 2,
    "AKIEC": 3,
    "BKL": 4,
    "DF": 5,
    "VASC": 6
}

INDEX_TO_LABEL = {v: k for k, v in LABEL_MAPPING.items()}

FULL_CLASS_NAMES = {
    "MEL": "Melanoma",
    "NV": "Melanocytic Nevus",
    "BCC": "Basal Cell Carcinoma",
    "AKIEC": "Actinic Keratosis / Intraepithelial Carcinoma",
    "BKL": "Benign Keratosis-like Lesions",
    "DF": "Dermatofibroma",
    "VASC": "Vascular Lesions"
}

NUM_CLASSES = len(CLASS_NAMES)
IMAGE_SIZE = (256, 256)
INPUT_SHAPE = (3, 256, 256)

HOSPITAL_IDS = ["hospital_A", "hospital_B", "hospital_C", "hospital_D"]
HOSPITAL_DISPLAY_NAMES = {
    "hospital_A": "Hospital A",
    "hospital_B": "Hospital B",
    "hospital_C": "Hospital C",
    "hospital_D": "Hospital D"
}
