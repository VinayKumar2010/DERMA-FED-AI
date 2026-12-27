# DERMA-FED AI — Local Setup & Demo Verification Guide

This guide describes how to set up, launch, configure, and verify the **DERMA-FED AI** FastAPI + React/Vite workstation on **Windows 10/11**.

> **Source-Only Export & Dependency Audit Note:** This clean source export excludes `.pt` model checkpoints and dataset files (`-NC` / redistribution boundaries). Without locally supplied artifacts, the FastAPI backend boots in safe degraded mode (`/api/health` returns `model_ready: false`), invalid uploads fail with `400/413/415/422`, and valid prediction/explainability/PDF requests fail closed with **`HTTP 503`**. In Phase 15.3 / 16.6 verification, frontend `npm ci` (`64` packages), `npm run lint` (`0` errors), `npm run build`, and `npm audit` (`0` vulnerabilities) passed; fresh Python `3.14.0` `requirements.txt` install + `pip check` passed with 1 unresolved upstream PyPI advisory on `pillow==13.0.0` (`CVE-2026-137940`, `fix=[]`, `PIL.ImageMath` unused). See §8–§9 for Render Static Site and control-plane hosting notes.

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
| `PORT` / `DERMA_PORT` | `8000` | Server listen port (`backend/main.py` checks hosting-injected `PORT`, then `DERMA_PORT`, then `8000`). |
| `DERMA_ENV` | `development` | Set to `production` to fail-closed (`HTTP 503`) on protected `POST` routes (`/api/analyze`, `/api/explain`, `/api/report`) if `DERMA_API_KEY` is unset, sanitize public `GET /api/health` errors, and disable `/docs`, `/redoc`, and reload. |
| `DERMA_API_KEY` | *(unset)* | Optional shared secret validated in constant time against `X-DERMA-API-KEY` header on protected `POST` compute routes. Required when `DERMA_ENV=production`. Never put this value in frontend `VITE_*` variables. |
| `DERMA_PUBLIC_RATE_LIMIT_PER_MIN` | `120` | Per-IP sliding-window requests/minute limit on public read-only `GET` routes (`/api/health`, `/api/federated-status`, `/api/evaluation-summary`). |
| `DERMA_RELOAD` | `false` | Enables `uvicorn` auto-reload in `backend/main.py` `__main__` only when `DERMA_ENV != "production"`. |
| `DERMA_OOD_GATE_ENABLED` | `true` | Enables 384-D `P1.1_skin_sum` OOD dermoscopic domain gate by default (`false` restores legacy unvalidated parity). |
| `DERMA_OOD_MODE` | `strict` | `strict` (default: EXIF-transposed + `>= 128×128 px` validated; Zone 1 `NON_DERMOSCOPIC_INPUT_REJECTED` & Zone 2 `DERMOSCOPIC_SUITABILITY_UNVERIFIED` both reject `HTTP 422`; missing OOD `HTTP 503`), `advisory` (Zone 2 warnings allowed), or `shadow` (silent log only). |
| `CORS_EXTRA_ORIGINS` | *(unset)* | Comma-separated allowed CORS origins beyond approved local dev ports (`5173`, `3000`, `8000`, `8080`). Trailing slashes are trimmed and `*` wildcards are rejected. |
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
- **`POST /api/analyze`, `/api/explain`, or `/api/report` returns `503 Service Unavailable`:** Either (a) `DERMA_ENV=production` is set without `DERMA_API_KEY`, or (b) required `.pt` model/OOD checkpoints are absent from this source-only export.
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

---

## 8. Source-Only Frontend Hosting (Render Free Static Site)

The frontend can be hosted separately as a static showcase without a live ML backend:

| Setting | Value |
| :--- | :--- |
| **Root Directory** | `frontend` |
| **Build Command** | `npm ci && npm run build` |
| **Publish Directory** | `dist` |
| **Optional Env Var** | `VITE_API_BASE_URL` *(only if connecting to a live API bridge; see `frontend/.env.example`)* |

- **CRITICAL — No Browser Secrets:** **Never** put `DERMA_API_KEY` or any private server credential inside `VITE_*` variables or frontend JavaScript (`Vite` inlines all `VITE_*` variables into the public static JS bundle).
- **Offline / No-Backend Behavior:** When `VITE_API_BASE_URL` is unset on a hosted static domain, `frontend/src/api/client.js` does not make fallback `:8000` calls; it reports an explicit backend-unavailable status (`HTTP 503` diagnostic error). Static hosting provides UI navigation, interactive Skin Anatomy SVG, client-side upload inspection, and local browser history only — it **does not** provide model inference.

---

## 9. Source-Only Backend Control-Plane Note (Experimental / Linux Unverified)

A lightweight deployment manifest ([requirements-render.txt](requirements-render.txt)) isolates control-plane dependencies (`fastapi`, `uvicorn[standard]`, `python-multipart`, `pyyaml`, `pillow`, `numpy`) and defers PyTorch/XAI/PDF imports so `/api/health`, `/api/federated-status`, and `/api/evaluation-summary` can start without `.pt` weights:

- **Proposed Render Start Command:** `uvicorn backend.main:app --host 0.0.0.0 --port $PORT --workers 1`
- **Requirements File:** `requirements-render.txt`
- **Important Limitations (Verified vs Unverified):**
  - **Linux installation (`requirements-render.txt`) and Linux container RSS have NOT been verified** (measured `48.8–64.8 MB` control-plane RSS values were obtained on Windows only and must not be assumed identical on Linux).
  - **Render Free Constraints:** Free web services spin down after `15` minutes of inactivity (`30–60s` cold starts), enforce a strict **`512 MB` RAM** ceiling, and provide an ephemeral filesystem.
  - **No Live Inference in Source-Only Deployment:** `.pt` checkpoints are excluded (`POST /api/analyze`, `/api/explain`, and `/api/report` fail closed with `HTTP 503`), and full PyTorch + Torchvision + Timm + Grad-CAM + `.pt` weights exceed `512 MB` RAM.
  - **No Free-Tier Guarantee:** Platform allowances (such as free bandwidth, build minutes, and instance hours) depend on Render's terms and may change or suspend at quota limits; keeping no payment method on file prevents overage billing rather than guaranteeing permanent zero-cost uptime.

---

## 10. Local Workstation ML Backend + Temporary HTTPS Tunnel (Render Bridge)

Because full ML inference (`torch`, `timm`, `grad-cam`, B5 Round 11 weights, and P1.1 OOD gate) exceeds Render Free's `512 MB` RAM limit, the zero-cost live-inference architecture connects the deployed Render Static frontend (`https://derma-fed-ai.onrender.com`) to a local CPU ML FastAPI backend over a temporary HTTPS tunnel (`₹0`, no credit card).

### 10.1 Dependency Manifest & Platform Compatibility Disclosures
- Use [`requirements-ml-cpu.txt`](requirements-ml-cpu.txt) for CPU-only inference (`torch`, `torchvision`, `timm`, `opencv-python-headless`, `grad-cam`, `matplotlib`, `fpdf2`, plus FastAPI/Uvicorn).
- **Inspected Environment:** Tested runtime and dependency metadata were observed strictly on **Windows `x86_64` with Python `3.14.0`**.
- **Untested Platforms & Python Versions:**
  - **Python `3.11–3.13`:** Not yet validated against `requirements-ml-cpu.txt`.
  - **Linux `x86_64`:** Not yet validated (CPU wheel resolution via `--extra-index-url https://download.pytorch.org/whl/cpu` and runtime behavior require direct Linux container verification).
  - **Linux `ARM64`:** Not yet validated (`torch`, `opencv-python-headless`, and `grad-cam` CPU wheel availability/compatibility on ARM64 Linux must be verified on target hardware).
- **Vulnerability Scanner Status:** `pip-audit` / `safety` was **NOT RUN** on `requirements-ml-cpu.txt` in this offline/audit state (`pip-audit` not installed); dependency vulnerability status remains unverified and must not be claimed vulnerability-free until scanned in the target environment.
- **Memory & Cold-Start Evidence Notice:** Measured Windows working-set RSS (`56.38 MB` idle control plane, `498.14 MB` active / `659.0 MB` peak post-inference) is **Windows measurement evidence only**, not Linux container evidence. Any `1.5–2 GB` cloud RAM planning target remains an engineering estimate, not a verified Linux hosting guarantee. No untested `Dockerfile` is shipped in this repository.

### 10.2 Starting the Hardened Local ML Backend
Set explicit production/auth variables, point to your locally verified B5 Round 11 and P1.1 artifacts, and restrict CORS to the exact Render Static Site origin:

```powershell
# PowerShell example (local workstation with verified artifacts)
$env:DERMA_ENV = "production"
$env:DERMA_AUTH_MODE = "api_key"
$env:DERMA_API_KEY = "<generate-strong-32+-char-random-secret>"
$env:DERMA_STRICT_ARTIFACT_HASH = "true"
$env:CORS_EXTRA_ORIGINS = "https://derma-fed-ai.onrender.com"

# Optional explicit paths when serving clean_export alongside external verified weights:
$env:DERMA_B5_MODEL_PATH = "<path-to-verified>/model_b5_round11.pt"
$env:DERMA_B5_PROTO_PATH = "<path-to-verified>/prototypes_b5_round11.pt"
$env:DERMA_OOD_CHECKPOINT_PATH = "<path-to-verified>/ood_domain_gate_phase2b.pt"

uvicorn backend.main:app --host 127.0.0.1 --port 8000 --workers 1
```

### 10.3 Exposing via Temporary HTTPS Tunnel & Connecting Frontend
1. Start a zero-cost temporary HTTPS tunnel targeting `http://127.0.0.1:8000` (e.g., `cloudflared tunnel --url http://127.0.0.1:8000`).
2. Configure `VITE_API_BASE_URL=https://<your-tunnel-hostname>/api` on the Render Static Site build so browser requests route to the live tunnel.
3. Open **Settings → Backend Bridge & Inference Engine Info** in the Render UI:
   - Paste your `DERMA_API_KEY` into **Operator Protected Inference Access Key** and click **Connect**.
   - The key is kept strictly in browser `sessionStorage` for the active tab only, transmitted only in the `X-DERMA-API-KEY` header on protected compute routes (`/api/analyze`, `/api/explain`, `/api/report`), and removed when clicking **Disconnect** or closing the tab.
4. **CRITICAL Security Rule:** Never put `DERMA_API_KEY` or any private server credential into `VITE_*` build environment variables. Everything under `VITE_*` is embedded publicly in the compiled JavaScript bundle.

### 10.4 Proxy Trust, Artifact Integrity & Security Hardening
- **Reverse Proxy Trust (`DERMA_TRUSTED_PROXY_CIDRS`):**
  - Unset or empty by default (**zero trusted proxies**): client rate-limiting and failed-auth throttling use the immediate socket peer (`request.client.host`), ignoring arbitrary client-supplied `X-Forwarded-For` headers so attackers cannot spoof throttle identities.
  - When deployed behind a reverse proxy, set `DERMA_TRUSTED_PROXY_CIDRS` strictly to the **official proxy CIDR/IP range documented by your hosting provider** (never `0.0.0.0/0` or `*`) and align Uvicorn's `--forwarded-allow-ips` / `--proxy-headers` setting with that exact proxy topology. Invalid or wildcard CIDR values fail safely to zero trusted proxies.
- **Mandatory Canonical Artifact Verification (`DERMA_ENV=production`):**
  - Production mode always enforces canonical SHA-256 verification before `torch.load` / `json.load` (`DERMA_STRICT_ARTIFACT_HASH=false` cannot disable verification and `DERMA_USE_PHASE47_ROLLBACK=true` fails closed in production).
  - B5 model/prototypes and the P1.1 OOD gate checkpoint (`528d9be1...`) and policy (`9fc2f8af...`) are verified against fixed canonical SHA-256 hashes regardless of override filename (`DERMA_OOD_CHECKPOINT_PATH`, `DERMA_OOD_POLICY_PATH`). Private `.pt` weights remain strictly outside public GitHub.
  - Never place `DERMA_API_KEY` or any private server credential into `VITE_*` variables.

### 10.5 Operational Limitations
- **Availability:** Live inference works only while the local workstation, Python FastAPI server, and HTTPS tunnel remain online.
- **Ephemeral Tunnel URLs:** Temporary free tunnel URLs change upon restart, requiring `VITE_API_BASE_URL` updates unless paired with a persistent domain.
- **CPU Latency:** First cold inference loads models and runs on CPU (`~1–5s`); repeated auth failures from the same IP trigger HTTP `429` throttling (`20` failures per `60s` window by default).
