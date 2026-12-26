# DERMA-FED AI — Licensing, Data Provenance & Asset Audit

**Scope:** Academic Engineering Research Prototype — Not Certified for Clinical Diagnosis (Clinical Validation: `0%`)  
**Audit References:** `ood_phase2a_license_verification.md`, `FINAL_DEPLOYMENT_READINESS_AUDIT.md`, Phase 6, Phase 7, Phase 14.3, Phase 14.8 & Phase 14.9 Audits

> **Important Legal Boundary:** Original project source code authored by the contributors is covered by the code-only MIT [`LICENSE`](LICENSE). Third-party npm/PyPI dependencies carry their own respective upstream OSS licenses (e.g., `MIT`, `ISC`, `Apache 2.0`; Python `fpdf2` carries `LGPL-3.0-or-later`). `CC-BY` licensing on the two bundled HIBA demo specimens (`ISIC_0079358`, `ISIC_0095134`) grants **zero** redistribution rights over external training datasets or `-NC`-restricted model weights, which are excluded from this source-only export. In Phase 15.3 / 16.6 connected dependency audits, `npm audit` reported `0` vulnerabilities (`vite@8.2.6`, `source-map-js@1.3.0`), while Python `pip-audit` reported `1` unresolved upstream advisory on **`pillow==13.0.0`** (`CVE-2026-137940` / `GHSA-rr9w-vmjp-9cg9`, `fix=[]` — no upstream fix available at audit time; `PIL.ImageMath` unused in codebase). Linux `requirements-render.txt` installation has not been verified.

---

## 1. Master Licensing & Provenance Audit Table (Clean Source Export)

| File or Asset | Source | Known License or Terms | Included in Clean Export? | Handling / Attribution | Human Review Required? |
| :--- | :--- | :--- | :---: | :--- | :---: |
| **Original Source Code** (`app/`, `backend/`, `clients/`, `models/`, `server/`, `utils/`, `tests/`, `frontend/src/`) | Project Authors | `MIT License (Original Source Code Only)` — see [`LICENSE`](LICENSE) | **Yes** | Original authored source code only; third-party packages retain upstream licenses | **No** |
| **`frontend/public/demo_sample_1.jpg`** (`ISIC_0079358`) | ISIC Archive v2 — HIBA (`collections:251`) | **`CC-BY`** (`Attribution: Hospital Italiano de Buenos Aires`) | **Yes (with attribution)** | Retained as dermoscopic `nv` demo specimen; attribute HIBA (`CC-BY`) | **No** |
| **`frontend/public/demo_sample_2.jpg`** (`ISIC_0095134`) | ISIC Archive v2 — HIBA (`collections:251`) | **`CC-BY`** (`Attribution: Hospital Italiano de Buenos Aires`) | **Yes (with attribution)** | Retained as dermoscopic `mel` demo specimen & subtle ambient backdrop tint; attribute HIBA (`CC-BY`) | **No** |
| **`frontend/public/favicon.svg`**, inline SVGs (`SkinAnatomyCutawaySvg.jsx`, etc.) | Project Authors (Original Phase 15.1 vector artwork) | `MIT` (Original authored project vector artwork; zero trademarked or third-party logos) | **Yes** | Original authored geometric medical dermoscopy mark; unused framework template SVGs (`react.svg`, `vite.svg`) removed cleanly | **No** |
| **Frontend Runtime Fonts** (`frontend/index.html`) | Google Fonts CDN (`fonts.googleapis.com` / `fonts.gstatic.com`) | Loaded dynamically via external CSS stylesheet link (upstream fonts under SIL Open Font License; `0` bundled font binaries) | **Runtime CDN link** | Typography: `Inter`, `Manrope`, `Plus Jakarta Sans`, `Cormorant Garamond`, `Cinzel`, `IBM Plex Mono`, `JetBrains Mono`, `Source Serif 4` | **No (runtime CDN)** |
| **Frontend Runtime Packages** (`frontend/package.json` & `package-lock.json`) | npm OSS ecosystem (`react@19.2.8` / `19.3.0`, `react-dom`, `framer-motion`, `three`, `tailwind-merge`, `tailwindcss`, `vite@8.2.6`, `@tailwindcss/postcss`, `oxlint` = **`MIT`**; `lucide-react` = **`ISC`**) | Permissive OSS (`MIT` / `ISC` — unused proprietary-licensed `gsap` removed cleanly in Phase 15.1) | **Yes (manifest/lockfile)** | Installed via `npm ci`; Phase 15.3 `npm audit` verified `0` vulnerabilities (`129` packages); Phase 16.6 `oxlint` & `vite build` passed | **No (re-scan on dependency upgrades)** |
| **Python Runtime Packages** (`requirements.txt`, `requirements-render.txt`) | PyPI OSS ecosystem (`torch`, `torchvision`, `timm`, `fastapi`, `uvicorn`, `grad-cam` = BSD/Apache/MIT; `flwr` = Apache 2.0; `fpdf2` = **LGPL-3.0-or-later**; `pillow` = MIT-CMU) | Mixed OSS (`MIT` / `BSD` / `Apache 2.0` / `LGPL-3.0-or-later`) | **Manifests only (`requirements*.txt`)** | Dynamic import only (`0` wheels bundled). Phase 15.3 `pip check` passed (`pip 26.3.1`); `pip-audit` flagged **unresolved upstream `pillow==13.0.0` `CVE-2026-137940` / `GHSA-rr9w-vmjp-9cg9`** (`fix=[]`, `PIL.ImageMath` unused). Linux `requirements-render.txt` install remains unverified | **Yes (track upstream Pillow release & verify Linux)** |
| **`checkpoints/phase_b_exp_b5/{model_b5_round11,prototypes_b5_round11}.pt`** | ImageNet `MobileViT-XS` + fine-tuned `HAM10000` | Inherits **`CC BY-NC 4.0`** non-commercial research constraint from HAM10000 | **Excluded (Binary)** | Supply locally for live inference; missing artifacts fail closed cleanly (`HTTP 503`) | **Yes (if distributing weights)** |
| **`experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_phase2b.pt`** (+ policy/config JSONs) | Trained on `phase2a_train` (includes HAM10000 `-NC`, BCN20000 `-NC`, COCO Flickr-ToU) | **`Non-Commercial Research Only`** (plus COCO Flickr-ToU training input caveat) | **Excluded** | Supply locally for strict `P1.1_skin_sum` OOD gating; missing OOD artifacts fail closed (`HTTP 503`) | **Yes (if distributing weights)** |
| **`data/raw/HAM10000`, `data/federated/`, `dataset/`** (`HAM10000`) | Harvard Dataverse `doi:10.7910/DVN/DBW86T` (Tschandl et al.) | **`CC BY-NC 4.0`** (Attribution-NonCommercial) | **Excluded** | Never commit or rehost raw dataset | **N/A** |
| **`phase2a_data/`** (`ISIC BCN20000`, `SIIM-ISIC`, `HIBA`, `ISIC Clinical`, `FairFace 1.25`, `MedMNIST+`, `COCO val2017`) | ISIC Archive v2, HuggingFaceM4, `Zenodo:10519652`, COCO CDN | `CC-BY-NC` / `CC-BY` / `CC BY 4.0` / COCO Flickr-ToU | **Excluded** | Strictly local research artifacts excluded via `.gitignore` | **N/A** |
| **Excluded Datasets:** `Derm7pt` (`SFU`), `Fitzpatrick17k`, `PAD-UFES-20` | External portals | `CC BY-NC-ND 4.0` (`-ND`), `CC BY-NC-SA 3.0` (`-SA`), API `404` | **N/A (Excluded)** | Not present in project; remain excluded | **No** |
| **Legacy Raster UI Artwork & Superseded Dead Components** (`5` dead JSX components, `5` superseded UI backdrop rasters, `1` superseded skin-anatomy bitmap, `1` macro scan bitmap, `10` ambient cell overlays, plus `57` unused legacy images) | Superseded local UI design prototypes | **`UNVERIFIED`** / Dead code | **Excluded (`0` remain in clean export)** | Replaced in Phases 14.3–14.9 by original CSS gradients, `CC-BY` `demo_sample_2.jpg` tint, and `SkinAnatomyCutawaySvg.jsx` | **No (already removed)** |
| **`backups/`, local `.zip` archives (`488.6 MB` / `102.9 MB`)** | Local project snapshots | Internal development backups | **Excluded** | Excluded via `.gitignore` | **N/A** |

---

## 2. Clean Export Media, Icon, SVG & Font Verification (`Phase 14.9`)

Inspection across this clean public-export staging tree confirms **zero unverified raster images**, **zero dead legacy JSX components**, **zero `.pt` model checkpoints**, and **zero research datasets** remain in the source package:

### A. Verified Redistributable Public Assets Present (`3` files in `frontend/`)
- `frontend/public/demo_sample_1.jpg` (`ISIC_0079358`, `CC-BY`, Hospital Italiano de Buenos Aires) — Built-in dermoscopic specimen (`nv`)
- `frontend/public/demo_sample_2.jpg` (`ISIC_0095134`, `CC-BY`, Hospital Italiano de Buenos Aires) — Built-in dermoscopic specimen (`mel`)
- `frontend/public/favicon.svg` — Original authored geometric medical dermoscopy SVG created in Phase 15.1 (`MIT` code/asset scope; unused `react.svg` & `vite.svg` scaffold files removed)

### B. Original Programmatic UI Visuals (No External Bitmap Artwork)
- `frontend/src/components/SkinAnatomyCutawaySvg.jsx` — Original React/SVG/CSS multi-layer skin anatomy cutaway (`Epidermis`, `Melanocytes`, `Dermis`, `Hypodermis`) added in Phase 14.5 to replace the excluded skin-anatomy bitmap.
- `frontend/src/index.css` & `frontend/src/components/SpatialArchitecturalEnvironment.jsx` — Original frosted-glass CSS backgrounds, CSS mesh gradients, and verified `CC-BY` `/demo_sample_2.jpg` ambient backdrop replacing all prior unverified scene rasters.
- Procedural vector animations (`AnimatedCellField.jsx`, `BiologicalOrb.jsx`, `BiometricOpticalLens.jsx`, `BrainNeuralNetwork.jsx`, `FederatedNetworkVisual.jsx`, `FlowingLightTrails.jsx`, `SynapticWireframeMesh.jsx`, `WelcomeGate.jsx`) — Pure inline SVG & CSS graphics authored inside the project.
- Dead components excluded in Phase 14.9 (`5` unmounted legacy `.jsx` files) had zero live imports/routes anywhere in the app; removing them eliminated all remaining references to external macro-scan and floating-cell bitmaps.

---

## 3. Research-Only & Attribution Requirements

- **HAM10000 Citation:** Tschandl, P., Rosendahl, C., & Kittler, H. The HAM10000 dataset, a large collection of multi-source dermatoscopic images of common pigmented skin lesions. *Sci. Data* 5, 180161 (2018), `doi:10.7910/DVN/DBW86T` (`CC BY-NC 4.0`).
- **ISIC HIBA Built-In Specimens Attribution:** `ISIC_0079358` & `ISIC_0095134` — Hospital Italiano de Buenos Aires (`CC-BY`, ISIC Archive v2 `collections:251`).
- **MedMNIST+ Citation & Disclaimer:** Yang, J. et al. (`Zenodo:10519652`, `CC BY 4.0`) — research use only, not intended for clinical diagnosis.
- **FairFace Citation:** Karkkainen, K. & Joo, J. (`HuggingFaceM4/FairFace`, `CC BY 4.0`).
- **Pre-Public GitHub Checklist:** Keep `.env*`, `data/`, `dataset/`, `checkpoints/**/*.pt`, `experiments/`, `backups/`, `*.zip`, `node_modules/`, and `dist/` excluded via `.gitignore`. This clean export contains **source code and `CC-BY`/project SVGs only**.
