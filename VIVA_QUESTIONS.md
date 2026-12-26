# DERMA-FED AI — Viva & Technical Defense Question Bank

> **Synchronized with Current Runtime:** `MobileViT-XS` (`B5 Round 11`, `256x256 [0,1]`), Full `HAM10000` (`6,981 / 1,540 / 1,494`), Strict `P1.1_skin_sum` OOD Gate, FastAPI + React/Vite Workstation.

---

### A. Project Scope & Problem Statement

#### Q1: What problem does DERMA-FED AI address?
**Answer**: Clinical dermatology AI typically requires pooling patient skin lesion photographs onto a central server, creating privacy and governance barriers. **DERMA-FED AI** is a research prototype for privacy-preserving federated skin lesion classification across 4 simulated hospital partitions, pairing `MobileViT-XS` 320-D prototype matching with Grad-CAM explainability and strict out-of-distribution (`OOD`) domain rejection.

#### Q2: Is DERMA-FED AI a clinical diagnostic tool?
**Answer**: No. It is an academic research prototype (`Clinical Validation: 0%`). Every UI screen and exported PDF dossier explicitly states that outputs are for research and educational demonstration only and must not replace board-certified dermatological examination.

---

### B. Dataset & Federated Partitioning (`HAM10000`)

#### Q3: What dataset and lesion classes are used?
**Answer**: The model is trained and evaluated on the full lesion-grouped **HAM10000** benchmark (**10,015** dermoscopic images across **7** classes in canonical order: `MEL` Melanoma, `NV` Melanocytic Nevus, `BCC` Basal Cell Carcinoma, `AKIEC` Actinic Keratoses / Intraepithelial Carcinoma, `BKL` Benign Keratosis-like Lesions, `DF` Dermatofibroma, and `VASC` Vascular Lesions).

#### Q4: How is the dataset split to prevent patient/lesion data leakage?
**Answer**: All splits are grouped strictly by `lesion_id` so multiple photographs of the same lesion never appear across different partitions:
- **Training:** `6,981` images across 4 simulated non-IID hospital clients
- **Validation:** `1,540` images
- **Locked Held-Out Test:** `1,494` images (kept untouched during training, calibration, and OOD threshold tuning)

#### Q5: What are the exact training sample counts across the 4 simulated hospital clients?
**Answer**: From `backend/api/router.py` (`/api/federated-status`):
- **Virtual Client A (Simulated):** `812` training images
- **Virtual Client B (Simulated):** `2,090` training images
- **Virtual Client C (Simulated):** `408` training images
- **Virtual Client D (Simulated):** `3,671` training images
- **Total Training Images:** `6,981` (these are simulated local HAM10000 partitions on local research compute, not external physical hospital servers).

---

### C. Image Validation, Security & Preprocessing

#### Q6: How are uploaded images validated and preprocessed before inference?
**Answer**: Every `/api/analyze`, `/api/explain`, and `/api/report` upload passes a multi-stage guard:
1. Streaming size cap at **10 MB** (`HTTP 413` if exceeded).
2. Magic-byte signature check, full Pillow container decoding (`JPEG`, `PNG`, `WEBP` only; `HTTP 415`/`400`), `<= 25 MP` limit, **`ImageOps.exif_transpose`** orientation normalization, and a minimum **`128 × 128 px`** dimension floor (`HTTP 422` `IMAGE_RESOLUTION_TOO_LOW` below minimum).
3. Preprocessing (`utils/preprocessing.py`): Square reflection-padded **`256 × 256`** bicubic resize scaled to **[0, 1]** RGB floats. Upscaling to `256 × 256` satisfies tensor geometry only — it never makes a blurry, low-resolution, or non-dermoscopic image suitable for classification. Images execute ephemerally in RAM with zero disk storage.

---

### D. Strict Out-of-Distribution (`P1.1_skin_sum`) Safety Gate

#### Q7: Why does the system include an OOD Gate before classifying skin lesions?
**Answer**: Closed-set nearest-centroid classification otherwise forces *any* image (e.g., a human face, scenery, or screenshot) into the nearest of the 7 skin lesion classes. The frozen **384-D `P1.1_skin_sum` OOD Gate** runs in **strict mode** by default (`DERMA_OOD_GATE_ENABLED=true`, `DERMA_OOD_MODE=strict`), hard-rejecting both **Zone 1** (`NON_DERMOSCOPIC_INPUT_REJECTED`) and **Zone 2** (`DERMOSCOPIC_SUITABILITY_UNVERIFIED`) with **`HTTP 422`** before classification, Grad-CAM, or PDF export.

#### Q8: What are the three OOD routing zones and verified test metrics?
**Answer**:
- **Zone 1 (Non-Dermoscopic OOD):** Hard-blocked (`HTTP 422 NON_DERMOSCOPIC_INPUT_REJECTED`, `99.91%` Z1 OOD rejection on historical `phase2a_test N=1,668`, domain `AUROC = 0.99992`).
- **Zone 2 (Uncertain / Clinical Borderline):** Also fail-closed hard-blocked under default Phase 14.7 `strict` mode (`HTTP 422 DERMOSCOPIC_SUITABILITY_UNVERIFIED`), preventing speculative lesion classification when dermoscopic suitability is unverified.
- **Zone 3 (Dermoscopic Valid):** Allowed (`HTTP 200`) with standard `0%` clinical-validation research disclaimers.
Missing or corrupted OOD/model artifacts (including source-only Git exports without `.pt` weights) fail closed with **`HTTP 503`** instead of bypassing validation.

---

### E. Model Architecture, Federated Learning & Privacy Honesty

#### Q9: Why choose `MobileViT-XS` and nearest-centroid prototypes?
**Answer**: `MobileViT-XS` combines lightweight depthwise/inverted residual convolutions with transformer self-attention (`~8.38 MB` for B5 Round 11, frozen at inference with `0` trainable parameters). Its L2-normalized **320-D** penultimate embeddings allow transparent, distance-based nearest-centroid matching (`d = ||z(x) - p_c||_2`) against `7 x 320` federated cosine prototypes (`W_norm`, scale `16.0`), displaying exact distances across all 7 classes rather than overconfident softmax probabilities.

#### Q10: How do `FedAvg` and `FedProx` work in B5 Round 11?
**Answer**: Across **12 federated rounds** (best checkpoint selected at **Round 11**), clients optimize locally with a **FedProx** proximal term (`mu = 0.01`) to bound local drift on non-IID client splits, then upload updates for sample-weighted **FedAvg** aggregation:
$$w_{\text{global}} = \sum_{k=1}^K \frac{n_k}{N} w_k, \qquad \mathcal{L}_{\text{local}} = \mathcal{L}_{\text{task}} + \frac{\mu}{2}\|w - w_{\text{global}}\|^2$$

#### Q11: Does DERMA-FED AI guarantee formal $(\epsilon, \delta)$-Differential Privacy?
**Answer**: **No—and the system explicitly discloses this limitation.** During B5 Round 11 training, client updates enforced **`L2` gradient norm clipping (`C = 1.0`)**, while **Gaussian DP-SGD noise was disabled (`noise_multiplier = 0.0`)** and **no formal RDP privacy accountant** was implemented. Accordingly, `/api/federated-status`, the React UI, and PDF dossiers state `Formal Privacy Bounds: Not Available` while highlighting zero raw-image transmission across client boundaries.

---

### F. Explainable AI (`Grad-CAM`) & Architecture Stack

#### Q12: How does Grad-CAM work and how is geometric alignment preserved?
**Answer**: `utils/explainability.py` computes Gradient-weighted Class Activation Maps against the final convolutional representation of `MobileViT-XS`, normalizes the saliency map, and resizes it cleanly back onto the un-mirrored, EXIF-corrected original dermoscopic specimen for visual inspection in the **Studio** view and PDF report. Importantly, **Grad-CAM is a post-hoc qualitative visualization overlay only — it does not prove causal reasoning or clinical validity.**

#### Q13: What is the production UI and reporting stack?
**Answer**: The primary application uses a **FastAPI** backend (`backend/main.py`, endpoints `/api/health`, `/api/federated-status`, `/api/evaluation-summary`, `/api/analyze`, `/api/explain`, `/api/report`) paired with a **React 19 + Vite** spatial workstation (`Home`, `Analyze`, `Research`, `Studio`, `Dossier`, `History`, `Settings`) and an in-memory **`fpdf2`** 2-page PDF Clinical Dossier generator. *(A legacy Streamlit entrypoint remains archived under `app/streamlit_app.py`.)*

---

### G. Quantitative Performance & Known Limitations

#### Q14: What are the verified held-out `B5 Round 11` test metrics (`N = 1,494`)?
**Answer**:
- **Overall Accuracy:** `65.80%`
- **Balanced Accuracy:** `45.18%`
- **Macro F1:** `0.3794` | **Weighted F1:** `0.6849`
- **Unique Classes Predicted:** `7 / 7`
- **Per-Class Strength vs Minority Weaknesses:** Strong majority `NV` recall (`77.61%`), moderate `MEL` (`49.07%`) and `BKL` (`41.18%`), weaker minority recall on `BCC` (`29.17%`) and `AKIEC` (`14.29%`) and low precision on `DF` (`10.26%`).

#### Q15: What are the key limitations and Phase 13 research findings?
**Answer**:
1. Severe HAM10000 class imbalance limits rare-class recall (`AKIEC`, `BCC`, `DF`).
2. Dataset lacks Fitzpatrick I–VI skin tone metadata, so dark-skin generalization is unverified.
3. Closed-set nearest-centroid classification still forces accepted scans into 1 of 7 classes.
4. Phase 13.2–13.11 exploratory research candidates (prior alignment, fine-tuned `A1 Dual Research`, spatial attention) revealed accuracy vs specificity trade-offs and remain **blocked from default production promotion** (`b5_baseline` remains the safe default).
