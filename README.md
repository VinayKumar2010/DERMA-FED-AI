# DERMA-FED AI — Federated Learning Based Privacy-Preserving Skin Lesion Classification

> **ACADEMIC RESEARCH PROTOTYPE DISCLAIMER**  
> DERMA-FED AI is a B.E. engineering research prototype evaluated solely on the academic HAM10000 benchmark. It has **not** been cleared or certified by the FDA, EMA, CDSCO, or any medical authority, is **not** clinically validated, and must never be used for patient diagnosis or clinical triage. Predictions are non-parametric prototype distance geometry (`d_c = ||z(x) - p_c||_2`), not calibrated diagnostic probabilities.

---

## 1. Project Overview & Research Motivation

Centralizing sensitive patient dermoscopy photographs into cloud training repositories raises significant governance and privacy concerns. Simultaneously, real-world clinical skin-lesion datasets like HAM10000 (`10,015` dermoscopic images across `7` classes) suffer from severe class imbalance (`58.3:1` NV vs DF) and non-IID cross-institution skew.

**DERMA-FED AI** implements an end-to-end **Federated Dermatology Research Workstation** combining:
- A **React + Vite** spatial clinical interface (`Home`, `Analyze`, `Research` [`Federated Network` / `Model Evaluation` / `Architecture & Info`], `Studio`, `Dossier`, `History`, `Settings`).
- A **Python FastAPI + PyTorch** inference and explainability API bridge running a lightweight **`MobileViT-XS`** backbone trained across **4 simulated federated hospital partitions** using **`FedAvg + FedProx (μ = 0.01)`**.
- **320-D Normalized Cosine Prototype Matching**, aspect-aligned **`Grad-CAM`** attribution (`backbone.final_conv`), strict **`P1.1_skin_sum` Out-of-Distribution (OOD) dermoscopic domain gating**, and **in-memory 2-page PDF clinical dossier generation** (`fpdf2`).

---

## 2. System Architecture

```
  [Browser: React 19 + Vite UI] (http://127.0.0.1:5173)
         │  Multipart image upload (JPEG/PNG/WEBP <= 10 MB, magic-byte + PIL checked)
         ▼
  [FastAPI API Bridge] (http://127.0.0.1:8000, backend/main.py & backend/api/router.py)
         ├──► Preprocess: EXIF transpose + min 128x128 check + aspect-preserving pad -> 256×256 RGB [0, 1]
         ├──► MobileViT-XS Backbone (Phase B exp_b5 Round 11, frozen eval)
         │       ├──► 384-D BackboneFeatures ──► Default-Strict P1.1 OOD Gate (Zone 1/2 -> HTTP 422)
         │       └──► 320-D LayerNorm L2-Normalized Embedding z(x)
         │                 └──► Euclidean Distance vs 7 Global Prototypes p_c: d_c = ||z(x) - p_c||_2
         ├──► Explainability: Grad-CAM on backbone.final_conv (visualization only, un-mirrored crop)
         └──► Dossier PDF: In-memory io.BytesIO PNG + matplotlib chart -> fpdf2 2-page PDF
```

---

## 3. Technology Stack & ML Pipeline Details

- **Frontend:** React `19.2`, Vite `8.2`, Tailwind CSS v4, `lucide-react`, `framer-motion`
- **Backend:** Python `3.11`, FastAPI, Uvicorn, `python-multipart`, `fpdf2` (pure in-memory PDF compilation — zero patient image files written to temporary disk)
- **Deep Learning & Explainability:** PyTorch, `timm` (`MobileViT-XS`, `cvnets_in1k` pretrained initialization), `pytorch-grad-cam` targeting `backbone.final_conv`
- **Four Simulated Client Partitions (HAM10000 Train `N = 6,981`):**
  - `Virtual Client A`: `812` training scans
  - `Virtual Client B`: `2,090` training scans
  - `Virtual Client C`: `408` training scans
  - `Virtual Client D`: `3,671` training scans
  - Validation Split: `1,540` scans | Untouched Held-Out Test Split: `1,494` scans (lesion-ID separated, zero leakage)
- **Federated Optimization & Classification:**
  - `FedAvg + FedProx (μ = 0.01)` with logit-adjusted cosine loss + regularization over a 12-round schedule (best validation selected at **Round 11**).
  - Non-parametric nearest-centroid classification over L2-normalized `[7, 320]` centroids (`MEL, NV, BCC, AKIEC, BKL, DF, VASC`), reporting raw Euclidean distance `d_c`, Relative Prototype Proximity (`%`), and Separation Margin (`d_2 - d_1`).
- **Privacy Scope (Accurate Statement):**
  - Training partitions remain locally isolated (`0` raw training images transmitted during simulation), and client updates enforce `L2` gradient norm clipping (`C = 1.0`).
  - **B5 Round 11 does NOT implement formal `DP-SGD` Gaussian noise injection or an RDP privacy accountant**, and federated learning alone does not guarantee differential privacy (`formal_dp_guaranteed: false`, `formal_epsilon: "Not Available"`).
- **OOD Dermoscopic Domain Gate (`utils/ood_gate.py`):**
  - Enabled by default (`DERMA_OOD_GATE_ENABLED=true`, `DERMA_OOD_MODE=strict`).
  - Uses frozen 384-D `DomainGateHead` + cosine/Mahalanobis anomaly bank (`P1.1_skin_sum`: `t_skin_valid=0.65`, `t_ood_hi=0.35`, `tau_anom_hi=4.8590`) to **hard-reject** non-dermoscopic uploads (`Zone 1 -> HTTP 422`) and borderline/clinical suitability-unverified uploads (`Zone 2 -> HTTP 422`, `DERMOSCOPIC_SUITABILITY_UNVERIFIED`) before 7-class inference/Grad-CAM/PDF, and fails closed (`HTTP 503`) if OOD artifacts are missing or invalid. Also enforces EXIF orientation normalization and a `128×128 px` minimum image dimension floor.

---

## 4. Installation, Startup & Sample Workflow

See **[SETUP_GUIDE.md](SETUP_GUIDE.md)** for full Windows step-by-step instructions. Quick local launch:

```powershell
# Terminal 1 — FastAPI Backend (OOD strict gate enabled by default)
.\venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — React + Vite Frontend
cd frontend
npx vite --host 127.0.0.1 --port 5173
```

### Built-In Demo Workflow (`http://127.0.0.1:5173`)
1. Open the Welcome Gate and click **Enter Clinical Workspace**.
2. On **Analyze**, choose **Nevus Specimen** (`ISIC_0079358`, `CC-BY` HIBA -> `NV`, Zone 3) or **Melanoma Specimen** (`ISIC_0095134`, `CC-BY` HIBA -> `MEL`, Zone 3), or upload a custom dermoscopic image (`JPEG`/`PNG`/`WEBP` `<= 10 MB`).
3. Review the predicted centroid match, `Prototype Euclidean Distance by Lesion Class` bar chart, ranked comparison (`#1..#7`), and Domain Validation status banner.
4. Open **Studio** (`Explainability`) to compare Original / Grad-CAM Overlay / Heatmap (`backbone.final_conv`) and adjust blend opacity.
5. Open **Dossier** (`Report`) to download a 2-page PDF analysis report (`derma_fed_analysis_report.pdf`).

*(Note: A legacy secondary Streamlit entrypoint remains in `app/streamlit_app.py` and `run_project.bat` for backward academic reference.)*

---

## 5. API Endpoints Overview (`backend/api/router.py`)

| Endpoint | Method | Purpose |
| :--- | :---: | :--- |
| `/api/health` | `GET` | Liveness, active checkpoint (`exp_b5_l2_cosine_la_reg_12r_r11`), and OOD gate status |
| `/api/federated-status` | `GET` | Live telemetry for the 4 simulated client nodes and honest DP/clipping scope |
| `/api/evaluation-summary` | `GET` | Verified held-out test metrics (`B5 Round 11`), confusion matrix, and 12-round validation trajectory |
| `/api/analyze` | `POST` | Stream-validates upload, runs `MobileViT-XS` + optional OOD gate, returns 7 distances & metrics |
| `/api/explain` | `POST` | Computes aligned un-mirrored `Grad-CAM` heatmap + overlay + patient educational guidance |
| `/api/report` | `POST` | Compiles and streams 2-page in-memory PDF dossier including Page-1 Domain Validation status |

---

## 6. Key Limitations & Further Documentation

- **Model Performance & Clinical Validation (`0%`):** Held-out accuracy is `65.80%` (`45.18%` balanced accuracy, `0.3794` Macro F1) on `HAM10000` (`N=1,494`); high-risk classes such as `AKIEC` (`14.29%` recall) and `MEL` (`49.07%` recall) remain constrained, and `Grad-CAM` serves only as a spatial visualization overlay rather than causal proof of clinical reasoning.
- **Demographic Validation Gap:** `HAM10000` lacks stratified validation across darker skin tones (**Fitzpatrick IV–VI**).
- **Local Model Dependencies (Source-Only Fail-Closed Behavior):** Trained `.pt` weights (`model_b5_round11.pt`, `prototypes_b5_round11.pt`, `ood_domain_gate_phase2b.pt`) carry `-NC` / dataset restrictions and are excluded from this clean source export. When omitted locally, the backend fails closed (`model_ready: false`, endpoints return `HTTP 503`) until supplied.

Read more in:
- [SETUP_GUIDE.md](SETUP_GUIDE.md) — Local environment setup & verification
- [MODEL_AND_EVALUATION.md](MODEL_AND_EVALUATION.md) — Complete B5 Round 11 & OOD metrics, architecture, and privacy disclosures
- [LICENSING_AND_PROVENANCE.md](LICENSING_AND_PROVENANCE.md) — Dataset, model weight, demo specimen, and UI asset license audit
- [LICENSE](LICENSE) — MIT License scoped strictly to original source code
