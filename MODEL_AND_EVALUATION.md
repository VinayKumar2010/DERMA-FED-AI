# DERMA-FED AI — Model Architecture, Evaluation & OOD Validation Specification

> **NOT A MEDICAL DEVICE — NOT CLINICALLY VALIDATED (`0%` Clinical Validation)**  
> This document records exact measured research metrics on the isolated HAM10000 benchmark and Phase 2A/2C OOD datasets. Predictions are geometric prototype distances, **not** calibrated clinical diagnostic probabilities. **`Grad-CAM` spatial overlays (`backbone.final_conv`) are post-hoc visualization tools only and do not constitute proof of model reasoning or clinical causality.**

---

## 1. Active Production Model (`Phase B exp_b5 Round 11`)

| Component | Exact Specification |
| :--- | :--- |
| **Experiment / Seed** | `exp_b5_l2_cosine_la_reg_12r` (Best validation selected: **Round 11** of 12, seed `42`) |
| **Backbone** | `MobileViT-XS` (`timm`, ImageNet `cvnets_in1k` pretrained initialization, fine-tuned across 4 simulated FL clients) |
| **Projection & Inference Representation** | `LayerNorm` 320-D L2-normalized embedding; non-parametric nearest-centroid matching against **`learned_prototype_weights (W_norm)`** (`[7, 320]`, cosine scale `16.0`) |
| **Input Configuration** | Aspect-preserving reflection padding to square + **`256×256` bicubic `[0, 1]` scaling** (`RGB`) |
| **Distance Metric** | Euclidean distance in L2-normalized 320-D space: `d_c = ||z(x) - p_c||_2` |
| **Explainability Target Layer** | **`backbone.final_conv`** (`Grad-CAM`, reflection-padded borders cropped back to native specimen coordinates) |
| **Federated Optimization** | `FedAvg + FedProx (μ = 0.01)` with logit-adjusted cosine loss and regularization across 4 simulated HAM10000 partitions (`N = 6,981` train, lesion-grouped zero-leakage splits) |

### Frozen Active Artifacts (Verified SHA-256)
- `checkpoints/phase_b_exp_b5/model_b5_round11.pt` (`8,783,257` bytes) — `C0852D515CD0698E6B7BCFC690DC11CC6B27067E431BBF6B1E83BAEBACC30DB2`
- `checkpoints/phase_b_exp_b5/prototypes_b5_round11.pt` (`20,501` bytes) — `E8ED944DB09DA539FCA56BE2A05A9969213DFC09BFBA3ECA756435BA2EBA7DB0`

*(Legacy Phase 47 rollback checkpoint remains preserved for compatibility via `DERMA_USE_PHASE47_ROLLBACK=1` and uses `224×224` bilinear ImageNet normalization; never reported as active metrics by default.)*

---

## 2. Privacy & Differential Privacy Limitations (Mandatory Disclosure)

1. **No Formal `DP-SGD` Guarantee in B5 Round 11:** B5 Round 11 does **not** apply formal Differentially Private SGD (`DP-SGD`), adds **zero** Gaussian DP noise during training (`dp_sgd_active = false`, `dp_noise_active_in_b5 = false`), and has **no** RDP/moments privacy accountant or formal `(ε, δ)` privacy bound (`formal_epsilon = "Not Available"`).
2. **Gradient Clipping vs Differential Privacy:** Applying client-level `L2` gradient norm clipping (`C = 1.0`) bounds update magnitude for training stability — **clipping alone without calibrated noise and privacy accounting does NOT provide differential privacy**.
3. **Federated Learning Alone ≠ Formal Privacy:** Keeping raw training images isolated within each simulated client partition prevents raw image pooling during training, but shared model weights and class prototypes can still leak information in theory; formal privacy guarantees are therefore explicitly disclaimed across the API, UI, and PDF dossier.

---

## 3. Validation vs Held-Out Test Metrics (`HAM10000`)

### Benchmark Progression Across Phases

| Stage / Checkpoint | Dataset Split | Overall Accuracy | Balanced Accuracy | Macro F1 | Weighted F1 |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Phase 1 Baseline** *(Historical)* | Untouched Test (`N=1,494`) | `17.54%` | `16.50%` | `0.1003` | — |
| **Phase 47 Recalibrated** *(Historical)* | Untouched Test (`N=1,494`) | `42.90%` | `29.95%` | `0.2364` | `0.4972` |
| **Phase B `exp_b5` Round 11** *(Validation)* | Validation Split (`N=1,540`) | `57.34%` | `49.98%` | `0.3705` | `0.6237` |
| **Phase B `exp_b5` Round 11 (ACTIVE)** | **Untouched Held-Out Test (`N=1,494`)** | **`65.80%`** | **`45.18%`** | **`0.3794`** | **`0.6849`** |

*(Held-out test split `N=1,494` remained strictly untouched during model training, hyperparameter choice, Round 11 selection, and Phase 2 OOD gate training/thresholding.)*

### Class-Wise Held-Out Test Performance (`N = 1,494`, B5 Round 11)

| Index | Class Code | Lesion Category | Test Support | Predicted | Precision | Recall | F1-Score |
| :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| `0` | **`MEL`** | Melanoma | `161` | `264` | `29.92%` | **`49.07%`** | `0.3718` |
| `1` | **`NV`** | Melanocytic Nevus | `1023` | `868` | `91.47%` | `77.61%` | `0.8398` |
| `2` | **`BCC`** | Basal Cell Carcinoma | `72` | `65` | `32.31%` | **`29.17%`** | `0.3066` |
| `3` | **`AKIEC`** | Actinic Keratosis / Intraep. Carcinoma | `49` | `28` | `25.00%` | **`14.29%`** | `0.1818` |
| `4` | **`BKL`** | Benign Keratosis-like Lesions | `153` | `151` | `41.72%` | `41.18%` | `0.4145` |
| `5` | **`DF`** | Dermatofibroma | `17` | `78` | **`10.26%`** | `47.06%` | `0.1684` |
| `6` | **`VASC`** | Vascular Lesions | `19` | `40` | `27.50%` | `57.89%` | `0.3729` |

### Key Clinical & Demographic Limitations
- **Severe Class Imbalance & Weak Minority/High-Risk Recall:** HAM10000 exhibits a `58.3:1` class imbalance (`NV` vs `DF`). As shown above, high-risk malignant/pre-malignant classes have constrained recall (**`AKIEC` `14.29%`**, **`BCC` `29.17%`**, **`MEL` `49.07%`**) and `DF` shows `10.26%` precision — making the model **unfit for medical screening or clinical triage**.
- **Fitzpatrick IV–VI Validation Gap:** HAM10000 originates predominantly from fair-skinned populations (Fitzpatrick I–III) and lacks stratified skin-tone labels across the `1,494`-sample held-out test set. Model accuracy, sensitivity, and false-negative behavior across darker skin tones (**Fitzpatrick IV–VI**) have **not** been independently validated.

---

## 4. Phase 2B.1 / Phase 9.5 / Phase 14.7 OOD & Input Validation Policy Summary

- **Architecture:** Frozen 3-class MLP `DomainGateHead` (~50K params on 384-D `MobileViT-XS` features, calibrated temperature `T_ood = 0.6016`) + 384-D sub-centroid cosine & Mahalanobis anomaly bank using the **`P1.1_skin_sum`** thresholds (`t_skin_valid = 0.65`, `t_ood_hi = 0.35`, preserved `tau_anom_hi = 4.8590`).
- **Input Integrity & Fail-Closed Production Behavior (`Phase 14.7`):**
  - **Pre-Check Guards:** `ImageOps.exif_transpose` normalizes EXIF smartphone camera orientation before sizing/rendering, and images with either dimension `< 128 px` fail closed with **`HTTP 422`** (`IMAGE_RESOLUTION_TOO_LOW`) across `/api/analyze`, `/api/explain`, and `/api/report`. *(Resizing/upscaling accepted inputs to `256×256` satisfies tensor geometry only and never converts a low-resolution or ordinary clinical photograph into a suitable dermoscopic scan.)*
  - **Default Strict Routing (`DERMA_OOD_GATE_ENABLED=true`, `DERMA_OOD_MODE=strict`):**
    - **`Zone 1` (Non-Dermoscopic OOD):** Hard-rejected **`HTTP 422`** (`NON_DERMOSCOPIC_INPUT_REJECTED`) before 7-class classification, Grad-CAM, or PDF export.
    - **`Zone 2` (Clinical / Borderline / Unverified Dermoscopic Suitability):** Under Phase 14.7 strict hardening, also **fail-closed hard-rejected `HTTP 422`** (`DERMOSCOPIC_SUITABILITY_UNVERIFIED`) rather than returning speculative lesion predictions (`advisory` mode remains available explicitly via `DERMA_OOD_MODE=advisory` for research inspection).
    - **`Zone 3` (Verified Dermoscopic Domain):** Proceeds (`HTTP 200`) to 7-class centroid distance matching, aligned Grad-CAM visualization, and PDF dossier compilation.
  - **Source-Only Missing-Artifact Fail-Closed Guard:** Because `.pt` model/OOD binaries are excluded from public source exports, public `GET /api/health` returns `HTTP 200` with `status: "degraded_missing_artifacts"` and `model_ready=false` / `ood_ready=false`, while protected prediction, explanation, and PDF endpoints fail closed with **`HTTP 503`** until verified artifacts are supplied locally.
- **Frozen Artifacts (Verified SHA-256):**
  - `experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_phase2b.pt` — `528D9BE11B892E080DE1C39A8D080C548599BD3A65C0AB517CD7C69EE57CE72A`
  - `experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_config.json` — `C4AB8F0E66C1774871C6B746AD54E847A476DA9184C45B8B1C35B61865A107CA`
  - `experiments/phase_b_ood_gate/phase2b_artifacts/ood_phase2b1_policy_config.json` (historical P1) — `CBB14051730A873AC77C6B970F4137F992B4B7B876E2BB89D5A81D73D916B422`
  - `experiments/phase_b_ood_gate/phase2b_artifacts/ood_phase95_p11_policy_config.json` (active strict P1.1) — `9FC2F8AFEE3A6E0DE0E5EE7668781DFC2BE63546B354BA2AC13697855F591E4C`
- **Historical Independent Test Split Zone Calibration (`phase2a_test`, `N = 1,668`, Zero HAM10000 Locked Test Overlap):**
  - Under the frozen `P1.1_skin_sum` 3-zone policy thresholds evaluated prior to Phase 14.7 strict Zone 2 blocking: `DERMOSCOPIC_VALID` (`393`): **`374` (`95.17%`)** Zone 3, `15` (`3.82%`) Zone 2, **`4` (`1.02%`)** Zone 1 FRR (`0.00%` vignetted FRR); `CLINICAL_BORDERLINE` (`150`): **`142` (`94.67%`)** Zone 2; `NON_DERMOSCOPIC_OOD` (`1,125`): **`1,124` (`99.91%`)** Zone 1 reject, `1` (`0.09%`) Zone 2, **`0` (`0.0%`)** unwarned Zone 3 FAR. Under Phase 14.7 strict production defaults, both Zone 1 and Zone 2 are rejected at `HTTP 422`.
  - **Ranking Discrimination:** `AUROC(p_ood vs derm) = 0.99992`, `AUPRC(p_ood vs derm) = 0.99997`.

---

## 5. Backend API Control-Plane, Authentication & Validation Ordering (`Phase 16.3–16.5`)

- **Public Read-Only `GET` Routes (`120` req/min/IP Rate Limit):** `/api/health`, `/api/federated-status`, and `/api/evaluation-summary` are exposed via `public_router` with a per-IP sliding-window rate limiter (`DERMA_PUBLIC_RATE_LIMIT_PER_MIN`, default `120` requests/minute/IP). In `DERMA_ENV=production`, `/docs`, `/redoc`, and `/openapi.json` are disabled (`404`), and public OOD path/internal error strings in `/api/health` are sanitized.
- **Protected `POST` Routes & `X-DERMA-API-KEY` Authentication:** `/api/analyze`, `/api/explain`, and `/api/report` require constant-time `X-DERMA-API-KEY` header verification when `DERMA_API_KEY` is configured. Under `DERMA_ENV=production`, missing `DERMA_API_KEY` fails closed with **`HTTP 503`**, and missing or mismatched `X-DERMA-API-KEY` headers return **`HTTP 401`**. Browser code and public `VITE_*` build variables must **never** store `DERMA_API_KEY` or any private server credential.
- **Phase 16.5 Pre-Model Input Validation Ordering:** Protected `POST` handlers enforce authentication first, then run image upload validation (`read_validated_image_upload`) before invoking `get_ml_engine()` so malformed or unsuitable uploads fail deterministically without triggering weight loading (`HTTP 400` empty/corrupted stream or invalid parameters, **`HTTP 413`** payload `> 10 MB`, **`HTTP 415`** non-JPEG/PNG/WEBP MIME or magic bytes, **`HTTP 422`** image dimensions `< 128 px` after EXIF transpose). Valid uploads then fail closed with **`HTTP 503`** whenever `.pt` model or OOD artifacts are missing or fail integrity verification.
- **Control-Plane Dependency Isolation (`requirements-render.txt`):** Isolates lightweight control-plane runtime dependencies (`fastapi`, `uvicorn[standard]`, `python-multipart`, `pyyaml`, `pillow`, `numpy`) and defers PyTorch, Grad-CAM, and `fpdf2` imports until inference execution so control-plane metadata routes start without `.pt` weights. Control-plane RSS (`~58–64 MB`) was measured on Windows Python `3.14` only; **Linux installation and Linux container RSS for `requirements-render.txt` remain unverified.**
