# DERMA-FED AI — Experimental Progression & Evaluation Record

> **Authoritative Source:** Grounded strictly in `MODEL_AND_EVALUATION.md`, `backend/api/router.py`, and archived Phase 1–13 experiment manifests.

---

## 1. Early Architectural Exploration (Legacy Phase 1–2 Baseline Context)

During initial exploratory prototyping (`MobileViT` vs `ViT-B/16` parameter-efficiency feasibility on an early `70`-image `49/14/7` subset with `224x224` ImageNet normalization), lightweight hybrid Vision Transformer capacity was benchmarked against standard `ViT-B/16`:

| Model Backbone | Total Parameters | Checkpoint Size | Role in Project |
| :--- | :---: | :---: | :--- |
| **ViT-B/16** | ~85.80M | ~327.38 MB | Heavy Transformer reference baseline (not selected for deployment) |
| **MobileViT-XS** | Lightweight Hybrid | ~8.38 MB (B5 R11) | Selected backbone for federated 320-D prototype learning |

*(Note: Early 49-train/14-val sanity runs suffered severe small-sample instability (`~14.29%` accuracy) and were superseded by full `HAM10000` lesion-grouped federated training in Phase 2 / Phase B.)*

---

## 2. Production Runtime Baseline (`Phase B — exp_b5 Round 11`)

The active default production checkpoint (`checkpoints/phase_b_exp_b5/model_b5_round11.pt` + `prototypes_b5_round11.pt`, `DEFAULT_ENGINE_MODE = "b5_baseline"`) was trained across the full lesion-grouped `HAM10000` federated split (`6,981` training scans across 4 simulated hospital partitions, `1,540` validation scans):

- **Input Configuration:** `256 x 256` bicubic resize, `[0, 1]` scaling
- **Federated Optimization:** `FedAvg` + `FedProx (mu = 0.01)` over `12` rounds (`best_round = 11`)
- **Classification Head:** `320-D` L2-normalized embedding + `7 x 320` normalized cosine prototypes (`scale = 16.0`)
- **Clipping & DP Scope:** `L2` gradient norm clipping `C = 1.0`, `noise_multiplier = 0.0` (no Gaussian DP-SGD noise or formal epsilon accountant claimed)

### Held-Out `HAM10000` Test Evaluation (`N = 1,494`)

| Metric | Value | Notes |
| :--- | :---: | :--- |
| **Overall Accuracy** | **65.80%** | Evaluated once on locked `HAM10000` test partition |
| **Balanced Accuracy** | **45.18%** | Macro-averaged recall across all 7 lesion classes |
| **Macro F1** | **0.3794** | Class-imbalance sensitive mean F1 |
| **Weighted F1** | **0.6849** | Frequency-weighted F1 |
| **Unique Predicted Classes** | **7 / 7** | All HAM10000 classes represented |

**Selected Per-Class Behavior (`N = 1,494`):**
- Majority `NV` recall: `77.61%` | Benign `BKL` recall: `41.18%` | Malignant `MEL` recall: `49.07%`
- Minority malignancy/pre-malignancy limits: `BCC` recall `29.17%`, `AKIEC` recall `14.29%`, `DF` precision `10.26%`.
- Skin tone / Fitzpatrick (`IV–VI`) performance is unstratified because `HAM10000` lacks Fitzpatrick labels.

---

## 3. Out-of-Distribution Dermoscopic Gate Evaluation (`P1.1_skin_sum`)

To prevent closed-set nearest-centroid predictions on everyday non-dermoscopic uploads (portraits, scenery, screenshots), DERMA-FED AI runs a frozen `384-D` OOD domain gate in **strict mode** before classifier inference:

- **Input Validation & Preprocessing:** `ImageOps.exif_transpose` normalization, **`>= 128 × 128 px`** minimum dimension gate (`IMAGE_RESOLUTION_TOO_LOW` -> `HTTP 422`), and `256 × 256` bicubic `[0, 1]` scaling *(upscaling does not make low-resolution or ordinary clinical photos dermoscopically suitable)*.
- **OOD Policy (`phase2a_test`, `N = 1,668`, Pre-Phase-14.7 Calibration Reference):**
  - **Historical P1.1 Threshold Benchmark (`N = 1,668`):** `99.91%` Zone 1 non-dermoscopic OOD rejection; domain discrimination `AUROC = 0.99992`.
  - **Current Strict Production Runtime (`Phase 14.7`):** **Both** `Zone 1` (`NON_DERMOSCOPIC_INPUT_REJECTED` -> `HTTP 422`) and `Zone 2` (`DERMOSCOPIC_SUITABILITY_UNVERIFIED` -> `HTTP 422`) fail closed before 7-class inference/Grad-CAM/PDF; only `Zone 3` (`HTTP 200`) proceeds. Source-only exports lacking `.pt` weights fail closed cleanly (`HTTP 503`). `Grad-CAM` serves strictly as spatial visualization (not proof of reasoning), and clinical validation remains `0%`.

---

## 4. Phase 13 Post-Integration Research Cycle Summary (Closed Research)

Across Phases `13.2–13.11`, controlled isolated experiments evaluated prior-alignment, layer-wise fine-tuning (`LP-FT + CBS` / `A1 Dual Research`), spatial attention pooling, domain robustness (`BCN20000` external malignant recall), and minority-class (`AKIEC`) discrimination strictly on permitted development/validation partitions (preserving locked test isolation):

- **Key Finding:** Multiple Pareto trade-offs emerged (improving validation balanced accuracy or external domain recall often traded off benign specificity or stability), and **no research candidate met all joint promotion criteria**.
- **Official Phase 13.11 Decision:** Close Phase 13 ML experimentation (`Production Candidate Promotion: BLOCKED`), preserve `b5_baseline` (`B5 Round 11`) as the verified runtime default, and transition to final software stabilization and submission readiness.
