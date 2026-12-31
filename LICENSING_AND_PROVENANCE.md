# DERMA-FED AI — Licensing, Data Provenance & Asset Audit

**Scope:** Academic Engineering Research Prototype — Not Certified for Clinical Diagnosis (Clinical Validation: `0%`)  
**Audit References:** `ood_phase2a_license_verification.md`, `FINAL_DEPLOYMENT_READINESS_AUDIT.md`, Phase 6, Phase 7, Phase 14.3, Phase 14.8 & Phase 14.9 Audits

> **Important Legal Boundary:** Original project source code authored by the contributors is covered by the code-only MIT [`LICENSE`](LICENSE). Third-party npm/PyPI dependencies carry their own respective upstream OSS licenses (e.g., `MIT`, `ISC`, `Apache 2.0`; Python `fpdf2` carries `LGPL-3.0-or-later`). `CC-BY` licensing on the two bundled HIBA demo specimens (`ISIC_0079358`, `ISIC_0095134`) grants **zero** redistribution rights over external training datasets or `-NC`-restricted model weights, which are excluded from this source-only export. Four project-generated synthetic laboratory/architectural backgrounds (`architectural/*.jpg`, `dermatology/dermatology_research_suite_bright.jpg`) created via workspace image-generation subagents (`261a09ee`, `712cf4d8`, `faad1260`, zero human/patient faces) have been restored under explicit upstream AI-output Terms-of-Service provenance tracking (not silently labeled MIT/CC-BY), whereas `frontend/public/welcome_hero_bg.webp` was restored cleanly on the Welcome Gate by explicit user approval (`Phase 18.3`) despite unverified external lesion provenance (`lesion_macro_scan.jpg` remains excluded). In Phase 15.3 / 16.6 connected dependency audits, `npm audit` reported `0` vulnerabilities (`vite@8.2.6`, `source-map-js@1.3.0`), while Python `pip-audit` reported `1` unresolved upstream advisory on **`pillow==13.0.0`** (`CVE-2026-137940` / `GHSA-rr9w-vmjp-9cg9`, `fix=[]` — no upstream fix available at audit time; `PIL.ImageMath` unused in codebase). Linux `requirements-render.txt` installation has not been verified.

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
| **Python Runtime Packages** (`requirements.txt`, `requirements-render.txt`, `requirements-ml-cpu.txt`) | PyPI OSS ecosystem (see verified Section 1A package metadata breakdown below) | Mixed OSS (`MIT` / `BSD` / `Apache-2.0` / `PSF-style` / `BSL-1.0` component / `LGPL-3.0-only`) | **Manifests only (`requirements*.txt`)** | Dynamic import only (`0` wheels bundled in repo). Phase 15.3 `pip check` & `pip-audit` previously flagged `pillow==13.0.0` (`CVE-2026-137940`, `fix=[]`); Phase 19.2 live `pip-audit` on `requirements-ml-cpu.txt` is **NOT RUN** (scanner unavailable offline without installing packages). Linux installation remains unverified | **Yes (review `LGPL-3.0`, `BSL-1.0`, & run `pip-audit` on Linux)** |
| **`checkpoints/phase_b_exp_b5/{model_b5_round11,prototypes_b5_round11}.pt`** | ImageNet `MobileViT-XS` + fine-tuned `HAM10000` | Inherits **`CC BY-NC 4.0`** non-commercial research constraint from HAM10000 | **Excluded (Binary)** | Supply locally for live inference; missing artifacts fail closed cleanly (`HTTP 503`) | **Yes (if distributing weights)** |
| **`experiments/phase_b_ood_gate/phase2b_artifacts/ood_domain_gate_phase2b.pt`** (+ policy/config JSONs) | Trained on `phase2a_train` (includes HAM10000 `-NC`, BCN20000 `-NC`, COCO Flickr-ToU) | **`Non-Commercial Research Only`** (plus COCO Flickr-ToU training input caveat) | **Excluded** | Supply locally for strict `P1.1_skin_sum` OOD gating; missing OOD artifacts fail closed (`HTTP 503`) | **Yes (if distributing weights)** |
| **`data/raw/HAM10000`, `data/federated/`, `dataset/`** (`HAM10000`) | Harvard Dataverse `doi:10.7910/DVN/DBW86T` (Tschandl et al.) | **`CC BY-NC 4.0`** (Attribution-NonCommercial) | **Excluded** | Never commit or rehost raw dataset | **N/A** |
| **`phase2a_data/`** (`ISIC BCN20000`, `SIIM-ISIC`, `HIBA`, `ISIC Clinical`, `FairFace 1.25`, `MedMNIST+`, `COCO val2017`) | ISIC Archive v2, HuggingFaceM4, `Zenodo:10519652`, COCO CDN | `CC-BY-NC` / `CC-BY` / `CC BY 4.0` / COCO Flickr-ToU | **Excluded** | Strictly local research artifacts excluded via `.gitignore` | **N/A** |
| **Excluded Datasets:** `Derm7pt` (`SFU`), `Fitzpatrick17k`, `PAD-UFES-20` | External portals | `CC BY-NC-ND 4.0` (`-ND`), `CC BY-NC-SA 3.0` (`-SA`), API `404` | **N/A (Excluded)** | Not present in project; remain excluded | **No** |
| **`frontend/public/architectural/spatial_architectural_{universe,analyze,welcome}.jpg`**, **`dermatology/dermatology_research_suite_bright.jpg`** | Workspace AI Image Generation (`261a09ee`, `712cf4d8`, `faad1260`, Nov–Dec 2026) | **Generated Project Artwork (Upstream Platform AI Terms Review)** — `0` external scraped images, `0` humans/patients | **Yes (`4` internal page photos)** | Empty clinical laboratory & diagnostic corridor visuals backing internal React pages (`Home`–`Settings`); **not** silently relabeled `MIT`/`CC-BY` | **Yes (confirm AI output redistribution terms)** |
| **`frontend/public/welcome_hero_bg.webp`** | User-attached Welcome Gate laboratory hero composite | **`UNVERIFIED`** (external clinical/lesion composite provenance unverified) | **Yes (Phase 18.3 user-approved)** | Exact original Welcome Gate backdrop & scanner visual restored per explicit user approval (`welcome_lab_bg.jpg` removed) | **Yes (verify redistribution rights)** |
| **`frontend/public/auth_lab_bg.jpg`** (`Unsplash ct10qdGv1hQ`, retrieved `2026-12-31`) | `National Cancer Institute` via Unsplash ([Photo URL](https://unsplash.com/photos/ct10qdGv1hQ)) | **Unsplash License** ([Official License](https://unsplash.com/license)) — free irrevocable non-exclusive worldwide license for commercial/non-commercial website & public repo use (prohibits selling unaltered copies or competing stock/ML compilation) | **Yes (Login page backdrop)** | Attribution to National Cancer Institute (`unsplash.com/photos/ct10qdGv1hQ`); **Rights caveat:** photograph depicts a person — independent model-release/publicity clearance was not established during this audit (not an original DERMA-FED AI asset) | **Yes (review person/publicity caveat)** |
| **Excluded Legacy Raster UI Artwork & Unverified Lesion Composites** (`lesion_macro_scan.jpg`, `skin_anatomy_cutout.png`, `assets/bg_*.jpg`, `10` ambient `living/` sprites, `5` dead JSX components) | User-attached / Legacy UI prototypes | **`UNVERIFIED`** / Superseded / External lesion origin | **Excluded (`0` remain in clean export)** | Excluded for public release safety; replaced cleanly by `CC-BY` `demo_sample_2.jpg`, `SkinAnatomyCutawaySvg.jsx`, and the `4` clean generated lab assets above | **Yes (if restoring external lesion assets)** |
| **`backups/`, local `.zip` archives (`488.6 MB` / `102.9 MB`)** | Local project snapshots | Internal development backups | **Excluded** | Excluded via `.gitignore` | **N/A** |

---

## 1A. Python Dependency License Inventory (`requirements-ml-cpu.txt`)

Observed PyPI metadata from local Windows Python `3.14.0` (`importlib.metadata`, Phase 19.2 Step 7/8). Package metadata strings below reflect declared upstream packaging metadata rather than a formal legal review:

| Package (`requirements-ml-cpu.txt`) | Specifier | Inspected Local Version | Declared License Metadata / Classifier | Manual Review Notes |
| :--- | :--- | :--- | :--- | :--- |
| `fastapi` | `>=0.115.0,<1.0.0` | `0.138.2` | `MIT` | Permissive |
| `uvicorn[standard]` | `>=0.30.0,<1.0.0` | `0.49.0` | `BSD-3-Clause` | Standard extras include upstream ASGI/HTTP libs; verify transitive environment via `pip-audit` |
| `python-multipart` | `>=0.0.9,<1.0.0` | `0.0.20` | `Apache-2.0` | Notice/attribution on redistribution |
| `pyyaml` | `>=6.0,<7.0` | `6.0.3` | `MIT` | Permissive |
| `pillow` | `>=10.3.0,<14.0.0` | `12.3.0` | `MIT-CMU` | Permissive; run `pip-audit` on target host (`requirements-ml-cpu.txt` scan currently **NOT RUN**) |
| `numpy` | `>=1.26.0,<3.0.0` | `2.3.4` | NumPy BSD-style (`BSD License` classifier) | Notice/attribution on redistribution |
| `torch` | `>=2.2.0,<3.0.0` | `2.13.0` | `Apache-2.0 AND Apache-2.0 WITH LLVM-exception AND BSD-2-Clause AND BSD-3-Clause AND BSL-1.0 AND MIT` | Composite license includes **BSL-1.0** component; review notice & terms for bundled container redistribution |
| `torchvision` | `>=0.17.0,<1.0.0` | `0.28.0` | `BSD` | Notice/attribution on redistribution |
| `timm` | `>=0.9.16,<2.0.0` | `1.0.29` | `Apache-2.0` | Notice/attribution on redistribution |
| `opencv-python-headless` | `>=4.9.0,<6.0.0` | `5.0.0.93` | `Apache 2.0` | Upstream wheels may include bundled media codecs; review third-party notices on binary/container redistribution |
| `grad-cam` | `>=1.4.8,<2.0.0` | `1.5.7` | `(Classifier only: MIT License)` | `License` field omitted in metadata; confirm upstream `LICENSE` file manually |
| `matplotlib` | `>=3.8.0,<4.0.0` | `3.11.1` | Matplotlib `1.3.0+` (`Python Software Foundation License` classifier) | Non-SPDX upstream license string; manual license review recommended for bundled binaries |
| `fpdf2` | `>=2.7.9,<3.0.0` | `2.8.8` | **`LGPL-3.0-only`** *(metadata of `2.8.8`)* | Copyleft (**LGPL-3.0**): see redistribution obligations below |

### `fpdf2` (`LGPL-3.0-only` / `LGPL-3.0-or-later`) Redistribution Obligations
- **Source-Only Git Release / Ordinary `pip` Installation:** This repository publishes only project Python source importing `fpdf2` dynamically (`0` `fpdf2` wheels bundled). End users obtain and install `fpdf2` directly via `pip`.
- **Bundled Containers / Frozen Executables:** If a downstream party builds and distributes a Docker container image, PyInstaller bundle, or archive containing `fpdf2` together with application code, `LGPL-3.0` obligations apply: preserve the `LGPL-3.0` license and copyright notices, retain user ability to replace/relink `fpdf2` independently, and provide corresponding `fpdf2` source/offer where required. This summary is an engineering notice, **not formal legal advice**.

---

## 2. Clean Export Media, Icon, SVG & Font Verification (`Phase 14.9`)

Inspection across this clean public-export staging tree confirms **zero dead legacy JSX components**, **zero `.pt` model checkpoints**, and **zero research datasets** remain in the source package (with `frontend/public/welcome_hero_bg.webp` explicitly flagged above as an `UNVERIFIED` external clinical/lesion composite restored by user directive in Phase 18.3):

### A. Verified Redistributable Public Assets Present (`3` files in `frontend/`)
- `frontend/public/demo_sample_1.jpg` (`ISIC_0079358`, `CC-BY`, Hospital Italiano de Buenos Aires) — Built-in dermoscopic specimen (`nv`)
- `frontend/public/demo_sample_2.jpg` (`ISIC_0095134`, `CC-BY`, Hospital Italiano de Buenos Aires) — Built-in dermoscopic specimen (`mel`)
- `frontend/public/favicon.svg` — Original authored geometric medical dermoscopy SVG created in Phase 15.1 (`MIT` code/asset scope; unused `react.svg` & `vite.svg` scaffold files removed)

### B. Original Programmatic UI Visuals (No External Bitmap Artwork)
- `frontend/src/components/SkinAnatomyCutawaySvg.jsx` — Original React/SVG/CSS multi-layer skin anatomy cutaway (`Epidermis`, `Melanocytes`, `Dermis`, `Hypodermis`) added in Phase 14.5 to replace the excluded skin-anatomy bitmap.
- `frontend/src/index.css` & `frontend/src/components/SpatialArchitecturalEnvironment.jsx` — Frosted-glass CSS surfaces paired with the 4 project-generated architectural/clinical backgrounds (`architectural/*.jpg`, `dermatology/dermatology_research_suite_bright.jpg`) for internal tabs and the user-approved `welcome_hero_bg.webp` backdrop on `WelcomeGate.jsx`.
- Procedural vector animations (`AnimatedCellField.jsx`, `BiologicalOrb.jsx`, `BiometricOpticalLens.jsx`, `BrainNeuralNetwork.jsx`, `FederatedNetworkVisual.jsx`, `FlowingLightTrails.jsx`, `SynapticWireframeMesh.jsx`, `WelcomeGate.jsx`) — Pure inline SVG & CSS graphics authored inside the project.
- Dead components excluded in Phase 14.9 (`5` unmounted legacy `.jsx` files) had zero live imports/routes anywhere in the app; removing them eliminated all remaining references to external macro-scan and floating-cell bitmaps.

---

## 3. Research-Only & Attribution Requirements

- **HAM10000 Citation:** Tschandl, P., Rosendahl, C., & Kittler, H. The HAM10000 dataset, a large collection of multi-source dermatoscopic images of common pigmented skin lesions. *Sci. Data* 5, 180161 (2018), `doi:10.7910/DVN/DBW86T` (`CC BY-NC 4.0`).
- **ISIC HIBA Built-In Specimens Attribution:** `ISIC_0079358` & `ISIC_0095134` — Hospital Italiano de Buenos Aires (`CC-BY`, ISIC Archive v2 `collections:251`).
- **MedMNIST+ Citation & Disclaimer:** Yang, J. et al. (`Zenodo:10519652`, `CC BY 4.0`) — research use only, not intended for clinical diagnosis.
- **FairFace Citation:** Karkkainen, K. & Joo, J. (`HuggingFaceM4/FairFace`, `CC BY 4.0`).
- **Pre-Public GitHub Checklist:** Keep `.env*`, `data/`, `dataset/`, `checkpoints/**/*.pt`, `experiments/`, `backups/`, `*.zip`, `node_modules/`, and `dist/` excluded via `.gitignore`. This clean export contains **source code and `CC-BY`/project SVGs only**.
