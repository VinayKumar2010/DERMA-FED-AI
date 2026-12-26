"""
Centralized Patient-Friendly Explanations & Safe Next-Step Guidance Module.
Shared by Streamlit UI pages (Explainability, Analysis Report) and PDF Exporter.
Strictly academic research prototype. Not intended for clinical diagnosis.
"""

# Class-Specific Controlled Explanations ("What does this result mean?")
PATIENT_EXPLANATIONS = {
    "AKIEC": "Actinic keratoses are rough or scaly skin changes that commonly develop on skin that has received a lot of sun exposure. Some actinic keratoses can develop into a type of skin cancer, so professional evaluation is important, especially if a spot changes, grows, bleeds, or does not heal.",
    "BCC": "Basal cell carcinoma is a common type of skin cancer that usually grows slowly and is often related to long-term sun exposure. It can sometimes look like a shiny bump, a persistent sore, or a changing skin patch. It should be evaluated by a dermatologist.",
    "BKL": "Benign keratosis-like lesions are generally non-cancerous skin growths or spots that can have different colors, shapes, and textures. They can sometimes look similar to other skin conditions, so a changing or unusual lesion should still be checked by a healthcare professional.",
    "DF": "Dermatofibroma is usually a harmless, firm skin growth that often appears as a small bump. It commonly remains stable over time, although its appearance can vary. A dermatologist can assess any new or changing growth.",
    "MEL": "Melanoma is a type of skin cancer that develops from pigment-producing skin cells and can be serious if it is not detected early. Changes in a mole or spot, such as changes in size, shape, color, or bleeding, should be evaluated promptly by a dermatologist.",
    "NV": "Melanocytic nevi are commonly known as moles. Most are benign collections of pigment-producing cells, although individual moles can vary in appearance. A mole that is new or changing should be evaluated by a healthcare professional.",
    "VASC": "Vascular lesions are skin changes related to blood vessels and may appear red, purple, or blood-vessel-like. Many vascular lesions are benign, but their appearance can vary. A dermatologist can determine what a particular lesion represents, especially if it is new, changing, bleeding, or painful."
}

# Safe Next-Step Guidance ("What You Can Do Next")
NEXT_STEPS_GUIDANCE = {
    "AKIEC": [
        "Keep an eye on any noticeable changes in the spot, such as size, texture, or scaling.",
        "Consider professional dermatological evaluation for this pre-cancerous or in-situ lesion category.",
        "Seek professional assessment if it bleeds, becomes painful, develops persistent crusting, or does not heal.",
        "Do not rely on the AI result alone to decide whether a lesion is harmless or concerning."
    ],
    "BCC": [
        "Schedule a formal in-person examination with a qualified dermatologist.",
        "Keep an eye on any noticeable changes in the spot, such as enlargement, pearly shine, or ulceration.",
        "Seek professional assessment if it bleeds, forms a persistent sore, or does not heal.",
        "Do not rely on the AI result alone to decide whether a lesion is harmless or concerning."
    ],
    "BKL": [
        "Keep an eye on any noticeable changes in the spot over time.",
        "Consider professional evaluation if the lesion is new, changing, or visually unusual.",
        "Seek professional assessment if it bleeds, becomes painful, or develops persistent irritation.",
        "Do not rely on the AI result alone to decide whether a lesion is harmless or concerning."
    ],
    "DF": [
        "Keep an eye on any noticeable changes in size, color, or firmness.",
        "Consider professional evaluation if the lesion is new, growing, or undergoing changes.",
        "Seek professional assessment if it becomes painful, bleeds, or causes discomfort.",
        "Do not rely on the AI result alone to decide whether a lesion is harmless or concerning."
    ],
    "MEL": [
        "Promptly schedule a priority evaluation with a qualified dermatologist or skin cancer specialist.",
        "Monitor for ABCDE signs: Asymmetry, Border irregularity, Color variation, Diameter >6mm, or Evolving changes.",
        "Seek immediate professional assessment if it bleeds, oozes, itches, or changes rapidly.",
        "Do not rely on the AI result alone to decide whether a lesion is harmless or concerning."
    ],
    "NV": [
        "Keep an eye on any noticeable changes in moles (size, shape, or color).",
        "Consider routine professional skin checkups or baseline body mole mapping.",
        "Seek professional assessment if a mole becomes asymmetrical, changes color, bleeds, or itches.",
        "Do not rely on the AI result alone to decide whether a lesion is harmless or concerning."
    ],
    "VASC": [
        "Keep an eye on any noticeable changes in color, size, or surface texture.",
        "Consider professional evaluation if the lesion is new, expanding, or cosmetically concerning.",
        "Seek professional assessment if it bleeds easily, becomes painful, or develops persistent irritation.",
        "Do not rely on the AI result alone to decide whether a lesion is harmless or concerning."
    ]
}

# Dermatologist Evaluation Criteria ("When to Consider Dermatologist Evaluation")
DERMATOLOGIST_CRITERIA = [
    "The spot is new or changing.",
    "Its size, shape, or color changes.",
    "It starts bleeding or crusting.",
    "It becomes painful or persistently irritated.",
    "It does not heal.",
    "You are concerned about the appearance of the lesion."
]

# Report Glossary ("How to Read This Report")
REPORT_GLOSSARY = {
    "Prediction": "What the AI classified this image as based on feature similarity.",
    "Prototype Distance": "How close the image feature representation was to a learned class prototype. Lower means closer.",
    "Relative Prototype Similarity": "A relative comparison across the seven class prototypes. It is not a medical probability or confidence score.",
    "Grad-CAM": "Areas of the image that contributed more strongly to the model's learned feature representation."
}
