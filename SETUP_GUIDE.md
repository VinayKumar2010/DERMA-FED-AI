# DERMA-FED AI — Local Setup & Demo Verification Guide

This guide describes how to set up, launch, configure, and verify the **DERMA-FED AI** FastAPI + React/Vite workstation on **Windows 10/11**.

> **Source-Only Export & Dependency Audit Note:** This clean source export excludes `.pt` model checkpoints and dataset files (`-NC` / redistribution boundaries). Without locally supplied artifacts, the FastAPI backend boots in safe degraded mode (`/api/health` returns `model_ready: false`) and prediction/explainability/PDF endpoints fail closed with **`HTTP 503`**. In staging verification (`Phase 14.8–14.9`), frontend `npm ci` (`60` packages from `package-lock.json`), `npm run lint`, and `npm run build` passed; clean upstream `pip install -r requirements.txt`, `pip-audit`, and `npm audit` should be verified on your connected target host (see §7).

---

## 1. Prerequisites

- **OS:** Windows 10/11 (PowerShell 5.1+ or Windows Terminal)
- **Python:** Python `3.11–3.14` (project runtime verified on Python `3.14.0` and legacy `3.11` environments)
- **Node.js & npm:** Node.js `20+` LTS and `npm`
- **Local Model & OOD Artifacts (Required to Run Live Inference):**
  - `checkpoints/phase_b_exp_b5/model_b5_round11.pt` (`~8.38 MB`)
  - `checkpoints/phase_b_exp_b5/prototypes_b5_round11.pt` (`~20 KB`)
  - *(Required under Default Strict Mode)* `experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_phase2b.pt`, `ood_domain_gate_config.json`, & `ood_phase95_p11_policy_config.json`

---

## 2. Python Virtual Environment & Backend Dependencies

```powershell
# 1. Navigate to workspace root
cd "C:\path\to\DERMA-FED-AI"

# 2. Create and activate virtual environment (if setting up fresh)
python -m venv venv
.\venv\Scripts\Activate.ps1

# 3. Install runtime dependencies
pip install --upgrade pip
pip install -r requirements.txt

# 4. Optional: install test HTTP client needed for FastAPI TestClient regression suite
pip install httpx
```

Verify environment integrity:
```powershell
.\venv\Scripts\python.exe -m pip check
```

---

## 3. Frontend Dependency Installation

```powershell
cd frontend
npm ci
# Use `npm install` only if regenerating lockfile; `npm ci` respects package-lock.json cleanly.
cd ..
```

---

## 4. Launching the Workstation (Backend + Frontend)

Open **two** PowerShell terminals in the repository root.

### Terminal 1 — FastAPI Backend Server (`Port 8000`)

**Default Strict Safe Mode (`DERMA_OOD_GATE_ENABLED=true`, `DERMA_OOD_MODE=strict`, P1.1 Policy):**
```powershell
.\venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

**Optional Legacy Research Mode (`DERMA_OOD_GATE_ENABLED=false` or `DERMA_OOD_MODE=advisory`):**
```powershell
$env:DERMA_OOD_GATE_ENABLED = "true"
$env:DERMA_OOD_MODE = "advisory"
.\venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
*(To test mobile access over local Wi-Fi / Windows Mobile Hotspot `192.168.137.1`, bind `--host 0.0.0.0`.)*

### Terminal 2 — React + Vite Frontend (`Port 5173`)

```powershell
cd frontend
npx vite --host 127.0.0.1 --port 5173
```
Open **`http://127.0.0.1:5173`** (or **`http://localhost:5173`**) in Chrome or Edge.

### Legacy Streamlit Dashboard (Optional Secondary Entrypoint)
```powershell
.\venv\Scripts\streamlit.exe run app\streamlit_app.py
# Or run interactive batch menu: run_project.bat
```

---

## 5. Local & Production Environment Configuration

| Environment Variable | Default | Purpose |
| :--- | :--- | :--- |
| `DERMA_ENV` | `development` | Set to `production` to fail-closed (`HTTP 503`) if `DERMA_API_KEY` is unset and disable `/docs`, `/redoc`, and reload. |
| `DERMA_API_KEY` | *(unset)* | Optional shared secret validated in constant time against `X-DERMA-API-KEY` header. Required when `DERMA_ENV=production`. |
| `DERMA_RELOAD` | `false` | Enables `uvicorn` auto-reload in `backend/main.py` `__main__` only when `DERMA_ENV != "production"`. |
| `DERMA_OOD_GATE_ENABLED` | `true` | Enables 384-D `P1.1_skin_sum` OOD dermoscopic domain gate by default (`false` restores legacy unvalidated parity). |
| `DERMA_OOD_MODE` | `strict` | `strict` (default: EXIF-transposed + `>= 128×128 px` validated; Zone 1 `NON_DERMOSCOPIC_INPUT_REJECTED` & Zone 2 `DERMOSCOPIC_SUITABILITY_UNVERIFIED` both reject `HTTP 422`; missing OOD `HTTP 503`), `advisory` (Zone 2 warnings allowed), or `shadow` (silent log only). |
| `CORS_EXTRA_ORIGINS` | *(unset)* | Comma-separated allowed CORS origins beyond approved dev ports (`5173`, `3000`, `8000`, `8080`). |
| `DERMA_USE_PHASE47_ROLLBACK` | `0` | Set `1` to roll back model/evaluation metrics to legacy Phase 47 checkpoint. |

---

## 6. How to Verify the Demo is Running

1. **Check Backend Health:**
   Open `http://127.0.0.1:8000/api/health` (or run `Invoke-RestMethod http://127.0.0.1:8000/api/health`). Confirm `"status": "online"`, `"model_ready": true`, `"engine_mode": "b5_baseline"`, `X-Content-Type-Options: nosniff`, and `"ood_ready": true` (`ood_gate.status == "ready"` under default strict mode).
2. **Run End-to-End UI Walkthrough (`http://127.0.0.1:5173`):**
   - Click **Enter Clinical Workspace** on the Welcome Gate (or click feature cards).
   - Go to **Analyze**, click **Nevus Specimen** (`demo_sample_1.jpg` / `ISIC_0079358`, `CC-BY`) -> click **Analyze Lesion Scan** -> verify `Melanocytic Nevus (NV)` prediction, 7-class prototype distance bar chart, and `Dermoscopic Image Accepted` banner (Zone 3 acceptance under default strict `P1.1_skin_sum` gate).
   - Open **Studio** to inspect the aligned `backbone.final_conv` Grad-CAM overlay and opacity slider.
   - Open **Dossier** and click **Export Publication PDF** -> verify 2-page `derma_fed_analysis_report.pdf` downloads cleanly with matching prediction, distance, and `DOMAIN VALIDATION STATUS`.
   - Open **Research -> Model Evaluation** & **Federated Network** -> confirm `65.80%` held-out test accuracy (`B5 Round 11`), `12`-round validation curve, `4` simulated partitions (`6,981` training scans), and accurate non-DP-SGD disclosure.
3. **Run Automated Verification Suites:**
   ```powershell
   .\venv\Scripts\python.exe -m unittest tests.prediction_consistency_regression_test tests.phase3_ood_integration_test tests.phase9_missing_artifact_safety_test tests.phase10_ood_strict_blocking_test tests.phase14_7_validation_hardening_test tests.phase46_federated_core_test -v
   cd frontend
   npm run lint
   npm run build
   ```
   *(In source-only mode without `.pt` checkpoints on disk, `phase9_missing_artifact_safety_test` validates degraded `HTTP 503` fail-closed safety directly; full-model inference tests require local B5 & OOD checkpoint placement.)*

---

## 7. Troubleshooting

- **Windows Store Python symlink error in sandboxed shells (`Unable to create process`):** Ensure your shell runs in normal user mode where `.\venv\Scripts\python.exe` resolves its base Python 3.11 runtime.
- **CORS blocked on custom Vite port (`5174`, etc.):** Run Vite explicitly on approved port `--port 5173` or `--port 3000`, or add the URL to `$env:CORS_EXTRA_ORIGINS`.
- **`/api/health` returns `503 Service Unavailable`:** `DERMA_ENV=production` is set without `DERMA_API_KEY`. Either set `$env:DERMA_API_KEY` or leave `DERMA_ENV=development` for local demos.
- **Online Staging Clean-Install & Security Verification (Run on Internet-Connected Host):**
  ```powershell
  python -m venv .venv_clean
  .\.venv_clean\Scripts\Activate.ps1
  pip install --upgrade pip
  pip install -r requirements.txt
  pip install httpx pip-audit
  pip check
  pip-audit
  cd frontend && npm ci && npm audit && npm run build
  ```
