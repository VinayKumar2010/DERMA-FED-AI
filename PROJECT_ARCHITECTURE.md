# DERMA-FED AI — System Architecture Specification

> **Status:** Authoritative Current Architecture (`B5 Round 11` Protected Runtime Default + Strict `P1.1_skin_sum` OOD Gate)  
> **Project Scope:** Research Prototype — Not Clinically Validated or Regulatory-Approved (`Clinical Validation: 0%`)

---

## 1. End-to-End Runtime Architecture

```text
  +-------------------------------------------------------------------+
  |  FRONTEND WORKSTATION (React 19 + Vite, Port 5173)                |
  |  WelcomeGate | Home | Analyze | Research | Studio | Dossier       |
  +-------------------------------------------------------------------+
                                   | HTTP / Multipart (10 MB cap)
                                   v
  +-------------------------------------------------------------------+
  |  FASTAPI APPLICATION BRIDGE (backend/main.py, backend/api/router) |
  |  /api/health | /api/federated-status | /api/evaluation-summary    |
  |  /api/analyze | /api/explain | /api/report                        |
  +-------------------------------------------------------------------+
           |                                       |
           | (1) Upload Streaming Guard             | (2) Dual Guarded ML Pipeline
           |     Magic-byte + Pillow verify         v
           |     EXIF transpose + >=128x128 px  +-----------------------------------+
           +-------------------------------->| PREPROCESSING (utils/preprocessing) |
                                             | 256x256 Bicubic RGB scaled [0, 1] |
                                             +-----------------------------------+
                                                               |
                                                               v
                                             +-----------------------------------+
                                             | FROZEN OOD GATE (utils/ood_gate)  |
                                             | 384-D Backbone Feature -> Domain  |
                                             | Head (P1.1_skin_sum, strict mode) |
                                             +-----------------------------------+
                                               | Zone 1 / Zone 2       | Zone 3 Accepted
                                               v                       v
                                    [HTTP 422 Blocked]       +-----------------------------------+
                                    (No Class / CAM / PDF)   | PROTOTYPE CLASSIFIER (B5 Round 11)|
                                                             | MobileViT-XS -> 320-D L2-Norm     |
                                                             | Nearest-Centroid 7-Class Match    |
                                                             +-----------------------------------+
                                                                       |
                                        +------------------------------+------------------------------+
                                        v                                                             v
                       +---------------------------------+                           +---------------------------------+
                       | EXPLAINABILITY (Grad-CAM)       |                           | CLINICAL REPORT PDF (fpdf2)     |
                       | Visual Overlay Only (Unproof)   |                           | In-Memory 2-Page Dossier Export |
                       +---------------------------------+                           +---------------------------------+
```

---

## 2. Core Technical Components

### 2.1 Dataset & Simulated Federated Partitions (`HAM10000`)
- **Dataset Scope:** Full `HAM10000` (`10,015` dermoscopic images across `7` classes: `MEL`, `NV`, `BCC`, `AKIEC`, `BKL`, `DF`, `VASC`).
- **Lesion-Grouped Splits:**
  - **Training:** `6,981` images distributed across 4 simulated non-IID hospital partitions:
    - **Virtual Client A (Simulated):** `812` training scans
    - **Virtual Client B (Simulated):** `2,090` training scans
    - **Virtual Client C (Simulated):** `408` training scans
    - **Virtual Client D (Simulated):** `3,671` training scans
  - **Validation:** `1,540` images
  - **Locked Held-Out Test:** `1,494` images (strictly isolated from training and threshold tuning)
- **Privacy Boundary:** Hospital partitions are local/simulated. During training and inference, raw lesion images never leave the client storage boundary (upload inference executes ephemerally in server RAM with zero disk image persistence).

### 2.2 Production Backbone & Nearest-Centroid Inference (`B5 Round 11`)
- **Default Production Mode:** `DEFAULT_ENGINE_MODE = "b5_baseline"` (protected runtime default in `app/model_loader.py`).
- **Backbone:** `MobileViT-XS` (`cvnets_in1k` pretrained initialization, frozen during inference: `trainable_params = 0`).
- **Preprocessing (`utils/preprocessing.py` & `backend/api/router.py`):** Applies `ImageOps.exif_transpose` orientation correction, enforces a minimum **`128 × 128 px`** dimension floor (`HTTP 422 IMAGE_RESOLUTION_TOO_LOW` below threshold), and performs square reflection-padded **`256 × 256`** bicubic resize scaled to `[0, 1]` floating-point RGB tensors. *(Note: Resizing/upscaling to `256 × 256` satisfies tensor geometry only and never renders a low-resolution or non-dermoscopic photograph clinically suitable.)*
- **Embedding & Classification:** Projection head outputs `320-D` L2-normalized features matched via Euclidean distance against `7 x 320` L2-normalized federated cosine prototypes (`W_norm`, scale `16.0`).
- **Closed-Set Note:** Nearest-centroid matching always assigns any accepted scan to its closest class among the 7 `HAM10000` centroids; `DomainValidationBanner` and PDF disclosures highlight this closed-set constraint.

### 2.3 Federated Optimization & Privacy Accounting (`backend/api/router.py`, `utils/differential_privacy.py`)
- **Federated Strategy:** `FedAvg` weighted sample aggregation combined with `FedProx` proximal regularization (`mu = 0.01`) across `12` total federated rounds (`best_round = 11`).
- **Privacy & Clipping Truthfulness:** Client updates enforce **`L2` gradient norm clipping (`C = 1.0`)**. **No Gaussian DP-SGD noise (`noise_multiplier = 0.0`) or formal Rényi Differential Privacy (`RDP`) accountant is active** in B5 Round 11; therefore, the platform explicitly displays `Formal Privacy Bounds: Not Available` and does **not** claim formal $(\epsilon, \delta)$ differential privacy guarantees.

### 2.4 Strict Out-of-Distribution Dermoscopic Domain Gate (`utils/ood_gate.py`)
- **Default Configuration:** `DERMA_OOD_GATE_ENABLED = "true"`, `DERMA_OOD_MODE = "strict"`, rule `P1.1_skin_sum`.
- **Thresholds & Routing:**
  - `t_skin_valid = 0.65`, `t_ood_hi = 0.35`, `tau_anom_hi = 4.858973` (384-D feature anomaly check).
  - **Zone 1 (Non-Dermoscopic OOD):** Hard-rejected with `HTTP 422` (`NON_DERMOSCOPIC_INPUT_REJECTED`) before lesion classification, Grad-CAM generation, or PDF export.
  - **Zone 2 (Clinical / Borderline / Uncertain Suitability):** Under Phase 14.7 strict hardening (`DERMA_OOD_MODE=strict`), uncertain dermoscopic suitability is **also fail-closed hard-rejected with `HTTP 422` (`DERMOSCOPIC_SUITABILITY_UNVERIFIED`)** rather than returning speculative predictions (`advisory` inspection requires explicit `DERMA_OOD_MODE=advisory`).
  - **Zone 3 (Dermoscopic Valid):** Accepted with standard research-prototype disclaimer.
- **Fail-Closed Safety:** Because source-only public exports exclude restricted `.pt` weights, missing or hash-corrupted model or OOD gate artifacts force `HTTP 503` service refusal on `/api/analyze`, `/api/explain`, and `/api/report` rather than random weights or silent gate bypass.

### 2.5 Explainability & Clinical Dossier Generation
- **Grad-CAM (`utils/explainability.py`):** Computes spatial gradient activation overlays over the final convolutional feature layer and maps heatmaps cleanly onto un-mirrored, aspect-aligned specimen thumbnails. **`Grad-CAM` is a post-hoc visual inspection overlay only — it does not prove causal model reasoning or clinical validity.**
- **In-Memory Clinical Dossier (`utils/pdf_generator.py`):** Generates a 2-page PDF report strictly in memory (`application/pdf`) containing the verified prediction, 7-class prototype distance table, spectral bar visual, Grad-CAM triad, active OOD validation banner, and privacy/clinical research disclaimers.
- **Legacy Secondary UI:** Optional historical Streamlit entrypoint remains archived under `app/streamlit_app.py`; the primary production interface is React 19 + Vite (`frontend/`).
