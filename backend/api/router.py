"""
FastAPI Router exposing UI endpoints: /api/health, /api/analyze, /api/explain, /api/report.
Calls EXISTING Python inference core without duplicating or refactoring ML code.
"""

from __future__ import annotations

import base64
from collections import deque
import datetime
import hashlib
import io
from pathlib import Path
import ipaddress
import logging
import os
import re
import secrets
import threading
import time
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile
from PIL import Image, ImageOps
from backend.api.auth import router as auth_router
from backend.api.auth import record_user_analysis, verify_user_token

from utils.constants import CLASS_NAMES, FULL_CLASS_NAMES
from utils.patient_explanations import PATIENT_EXPLANATIONS, NEXT_STEPS_GUIDANCE
from utils.ood_gate import (
    get_ood_runtime_config,
    get_ood_gate_status,
    evaluate_ood_gate_from_f384,
    disabled_domain_validation_payload,
    build_ood_rejection_detail,
)
from backend.model_loader import (
    get_device,
    get_selected_engine_mode,
    _is_phase47_rollback,
    load_final_model,
    load_federated_prototypes,
    load_a1_dual_engine,
    clear_a1_dual_engine_cache,
)

GRADCAM_TARGET_LAYER_NAME = "backbone.final_conv (MobileViT-XS)"

logger = logging.getLogger("derma_fed.api")
if not logger.handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(logging.Formatter("[%(asctime)s] [%(levelname)s] %(name)s: %(message)s"))
    logger.addHandler(_handler)
    logger.setLevel(logging.INFO)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB ceiling
MAX_IMAGE_PIXELS = 25_000_000        # 25 MP decompression bomb limit
MIN_IMAGE_DIMENSION = 128            # Preserves 256x144 demo specimens while blocking tiny icons/thumbnails
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp", "application/octet-stream", ""}

Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS

_AUTH_FAIL_LOCK = threading.Lock()
_AUTH_FAIL_WINDOWS: dict[str, deque[float]] = {}
_RATE_LIMIT_LOCK = threading.Lock()
_PUBLIC_RATE_WINDOWS: dict[str, deque[float]] = {}
_USER_RATE_LOCK = threading.Lock()
_USER_RATE_WINDOWS: dict[str, deque[float]] = {}


def _parse_ip_literal(raw: str):
    """Parses a single IPv4/IPv6 address literal (no CIDRs, wildcards, or zone IDs) and canonicalizes IPv4-mapped IPv6."""
    val = (raw or "").strip()
    if not val or "/" in val or "%" in val or "*" in val:
        return None
    if val.startswith("["):
        end_bracket = val.find("]")
        if end_bracket == -1:
            return None
        rest = val[end_bracket + 1 :]
        if rest and not (rest.startswith(":") and rest[1:].isdigit()):
            return None
        val = val[1:end_bracket]
    elif val.count(":") == 1 and "." in val:
        host, port = val.rsplit(":", 1)
        if not port.isdigit():
            return None
        val = host
    try:
        ip = ipaddress.ip_address(val)
    except ValueError:
        return None
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        return ip.ipv4_mapped
    return ip


def _parse_trusted_proxy_networks() -> tuple:
    """
    Parses DERMA_TRUSTED_PROXY_CIDRS safely.
    - Empty/unset => zero trusted proxies (returns ()).
    - Rejects malformed entries, wildcards, and universal networks (0.0.0.0/0, ::/0, ::ffff:0:0/96),
      failing safely to zero trusted proxies on any invalid configuration.
    """
    raw = os.environ.get("DERMA_TRUSTED_PROXY_CIDRS", "").strip()
    if not raw:
        return ()

    v4_mapped_all = ipaddress.IPv6Network("::ffff:0:0/96")
    networks = []
    for token in raw.split(","):
        entry = token.strip()
        if not entry or "*" in entry or "%" in entry:
            logger.error("Invalid DERMA_TRUSTED_PROXY_CIDRS entry; failing safe to zero trusted proxies.")
            return ()
        try:
            net = ipaddress.ip_network(entry, strict=False)
        except ValueError:
            logger.error("Malformed DERMA_TRUSTED_PROXY_CIDRS entry; failing safe to zero trusted proxies.")
            return ()
        if isinstance(net, ipaddress.IPv6Network) and net.prefixlen == 128 and net.network_address.ipv4_mapped is not None:
            net = ipaddress.ip_network(net.network_address.ipv4_mapped, strict=False)
        if net.prefixlen == 0 or (isinstance(net, ipaddress.IPv6Network) and (net.subnet_of(v4_mapped_all) and net.prefixlen <= 96)):
            logger.error("Wildcard/universal network disallowed in DERMA_TRUSTED_PROXY_CIDRS; failing safe to zero trusted proxies.")
            return ()
        networks.append(net)
    return tuple(networks)


def _is_trusted_proxy_ip(ip, trusted_nets: tuple) -> bool:
    return any(ip.version == net.version and ip in net for net in trusted_nets)


def _extract_client_ip(request: Request) -> str:
    """
    Resolves client IP safely:
    - Uses immediate peer (request.client.host) by default; ignores X-Forwarded-For unless immediate peer is trusted.
    - When immediate peer is in DERMA_TRUSTED_PROXY_CIDRS, walks X-Forwarded-For right-to-left skipping trusted hops.
    - Ignores spoofed leftmost entries and stops safely before malformed tokens.
    """
    raw_peer = (request.client.host if request.client and request.client.host else "").strip()
    if not raw_peer:
        return "unknown"

    peer_ip = _parse_ip_literal(raw_peer)
    if peer_ip is None:
        return "testclient" if raw_peer == "testclient" else "unknown"

    trusted_nets = _parse_trusted_proxy_networks()
    if not trusted_nets or not _is_trusted_proxy_ip(peer_ip, trusted_nets):
        return peer_ip.compressed

    xff = request.headers.get("x-forwarded-for", "").strip()
    if not xff:
        return peer_ip.compressed

    last_valid = peer_ip
    for hop in reversed(xff.split(",")):
        hop_ip = _parse_ip_literal(hop)
        if hop_ip is None:
            return last_valid.compressed
        if _is_trusted_proxy_ip(hop_ip, trusted_nets):
            last_valid = hop_ip
            continue
        return hop_ip.compressed

    return last_valid.compressed


def _check_auth_throttle(client_ip: str) -> None:
    try:
        max_fails = int(os.environ.get("DERMA_AUTH_MAX_FAILS_PER_MIN", "20"))
    except ValueError:
        max_fails = 20
    if max_fails <= 0:
        return
    now = time.monotonic()
    cutoff = now - 60.0
    with _AUTH_FAIL_LOCK:
        window = _AUTH_FAIL_WINDOWS.setdefault(client_ip, deque())
        while window and window[0] < cutoff:
            window.popleft()
        if len(window) >= max_fails:
            raise HTTPException(
                status_code=429,
                detail="Too Many Requests: Repeated unauthorized authentication attempts blocked. Retry in 60 seconds.",
            )


def _record_auth_failure(client_ip: str) -> None:
    now = time.monotonic()
    cutoff = now - 60.0
    with _AUTH_FAIL_LOCK:
        window = _AUTH_FAIL_WINDOWS.setdefault(client_ip, deque())
        while window and window[0] < cutoff:
            window.popleft()
        window.append(now)


def _load_expected_api_key_hash() -> str:
    configured_path = os.environ.get("DERMA_API_KEY_SHA256_FILE", "").strip()
    hash_path = Path(configured_path) if configured_path else (
        Path.home() / ".config" / "derma_api_key.sha256"
    )
    try:
        value = hash_path.read_text(encoding="utf-8").strip()
    except OSError:
        return ""
    if len(value) != 64 or any(c not in "0123456789abcdef" for c in value):
        return ""
    return value


async def verify_api_key(request: Request):
    """Validate operator API key in api_key or hybrid mode."""
    auth_mode = os.environ.get("DERMA_AUTH_MODE", "api_key").strip().lower() or "api_key"
    if auth_mode not in {"api_key", "hybrid"}:
        logger.error("Security misconfiguration: unsupported DERMA_AUTH_MODE configured.")
        raise HTTPException(
            status_code=503,
            detail="Service Unavailable: Unsupported authentication mode configured.",
        )

    env_mode = os.environ.get("DERMA_ENV", "development").strip().lower()
    expected_hash = _load_expected_api_key_hash()
    expected_key = os.environ.get("DERMA_API_KEY", "").strip()

    if not expected_hash and not expected_key:
        if env_mode == "production" or auth_mode == "hybrid":
            logger.error("API-key verifier is not configured for this authentication mode.")
            raise HTTPException(
                status_code=503,
                detail="Service Unavailable: Operator API-key authentication is not configured.",
            )
        return

    client_ip = _extract_client_ip(request)
    _check_auth_throttle(client_ip)

    provided_key = request.headers.get("X-DERMA-API-KEY", "").strip()
    if expected_hash:
        provided_hash = hashlib.sha256(provided_key.encode("utf-8")).hexdigest() if provided_key else ""
        valid = bool(provided_hash) and secrets.compare_digest(provided_hash, expected_hash)
    else:
        valid = bool(provided_key) and secrets.compare_digest(provided_key, expected_key)

    if not valid:
        _record_auth_failure(client_ip)
        logger.warning(
            "Rejected unauthorized API request to %s from client_ip=%s",
            request.url.path,
            client_ip,
        )
        raise HTTPException(
            status_code=401,
            detail="Unauthorized: Valid X-DERMA-API-KEY header required.",
        )


async def verify_hybrid_auth(request: Request):
    """Preserve operator API-key access and allow authenticated JWT users."""
    mode = os.environ.get("DERMA_AUTH_MODE", "api_key").strip().lower() or "api_key"

    if mode == "api_key":
        return await verify_api_key(request)
    if mode != "hybrid":
        raise HTTPException(503, "Unsupported authentication mode configured.")

    if request.headers.get("X-DERMA-API-KEY", "").strip():
        return await verify_api_key(request)

    authorization = request.headers.get("Authorization", "")
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Valid API key or bearer token required.")

    user = verify_user_token(authorization[7:].strip())
    request.state.user = user

    path = request.url.path
    limit = 3 if path.endswith("/report") else 5
    key = f"{user['id']}:{path}"
    now = time.monotonic()
    cutoff = now - 60.0

    with _USER_RATE_LOCK:
        window = _USER_RATE_WINDOWS.setdefault(key, deque())
        while window and window[0] < cutoff:
            window.popleft()
        if len(window) >= limit:
            raise HTTPException(429, "User request limit exceeded. Retry shortly.")
        window.append(now)

    return user


def _is_production_mode() -> bool:
    return os.environ.get("DERMA_ENV", "development").strip().lower() == "production"


def _is_api_key_required() -> bool:
    auth_mode = os.environ.get("DERMA_AUTH_MODE", "api_key").strip().lower() or "api_key"
    return (
        auth_mode == "hybrid"
        or bool(os.environ.get("DERMA_API_KEY", "").strip())
        or bool(_load_expected_api_key_hash())
        or _is_production_mode()
    )


def _sanitize_public_ood_status(ood_status: dict) -> dict:
    """Removes verbose path/internal error details from public health output in production."""
    if not _is_production_mode() or not isinstance(ood_status, dict):
        return ood_status
    sanitized = dict(ood_status)
    if sanitized.get("error"):
        sanitized["error"] = "OOD domain gate artifact unavailable."
    return sanitized


async def rate_limit_public_routes(request: Request):
    """Lightweight sliding-window rate limiter protecting public read-only metadata routes."""
    try:
        limit = int(os.environ.get("DERMA_PUBLIC_RATE_LIMIT_PER_MIN", "120"))
    except ValueError:
        limit = 120
    if limit <= 0:
        return

    client_ip = _extract_client_ip(request)
    now = time.monotonic()
    cutoff = now - 60.0

    with _RATE_LIMIT_LOCK:
        window = _PUBLIC_RATE_WINDOWS.setdefault(client_ip, deque())
        while window and window[0] < cutoff:
            window.popleft()
        if len(window) >= limit:
            raise HTTPException(
                status_code=429,
                detail="Too Many Requests: Public metadata rate limit exceeded. Please retry shortly.",
            )
        window.append(now)


public_router = APIRouter(dependencies=[Depends(rate_limit_public_routes)])
protected_router = APIRouter(dependencies=[Depends(verify_hybrid_auth)])
router = APIRouter()

WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

def _detect_magic_format(header: bytes) -> str | None:
    """Identifies genuine image container via leading file signature magic bytes."""
    if header.startswith(b"\xff\xd8\xff"):
        return "JPEG"
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return "PNG"
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return "WEBP"
    return None

async def read_validated_image_upload(request: Request, file: UploadFile) -> tuple[bytes, Image.Image]:
    """
    Streams multipart UploadFile up to MAX_UPLOAD_BYTES (10 MB), checks magic bytes,
    verifies Pillow container integrity, and returns (raw_bytes, rgb_pil_image).
    """
    cl_header = request.headers.get("content-length")
    if cl_header:
        try:
            if int(cl_header) > MAX_UPLOAD_BYTES + 262144:
                raise HTTPException(
                    status_code=413,
                    detail="Payload Too Large: Request size exceeds the 10 MB upload ceiling."
                )
        except ValueError:
            pass

    ctype = (file.content_type or "").lower().split(";")[0].strip()
    if ctype and ctype not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=415,
            detail="Unsupported Media Type: Only JPEG, PNG, and WEBP dermoscopic images are accepted."
        )

    chunks = []
    total_size = 0
    while True:
        chunk = await file.read(65536)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail="Payload Too Large: Uploaded dermoscopic image exceeds 10 MB limit."
            )
        chunks.append(chunk)

    if total_size == 0:
        raise HTTPException(status_code=400, detail="Invalid image: Uploaded file is empty.")

    contents = b"".join(chunks)
    sig_fmt = _detect_magic_format(contents[:16])
    if sig_fmt is None:
        raise HTTPException(
            status_code=415,
            detail="Unsupported Media Type: Invalid image file signature. Expected JPEG, PNG, or WEBP."
        )

    try:
        with Image.open(io.BytesIO(contents)) as probe:
            probe.verify()
        with Image.open(io.BytesIO(contents)) as decoded:
            actual_fmt = (decoded.format or "").upper()
            if actual_fmt not in ALLOWED_IMAGE_FORMATS or actual_fmt != sig_fmt:
                raise HTTPException(
                    status_code=415,
                    detail="Unsupported Media Type: Image format does not match file signature."
                )
            decoded.load()
            try:
                decoded = ImageOps.exif_transpose(decoded)
            except Exception:
                logger.debug("EXIF orientation transpose skipped for unreadable EXIF metadata.")
            pil_img = decoded.convert("RGB")
    except HTTPException:
        raise
    except Image.DecompressionBombError:
        logger.warning("Rejected oversized pixel payload exceeding decompression guard.")
        raise HTTPException(
            status_code=413,
            detail="Payload Too Large: Image dimensions exceed safe 25-megapixel processing limit."
        )
    except Exception:
        logger.warning("Rejected malformed image stream with %s signature.", sig_fmt)
        raise HTTPException(
            status_code=400,
            detail="Invalid image: Malformed or corrupted JPEG, PNG, or WEBP file."
        )

    w, h = pil_img.size
    if min(w, h) < MIN_IMAGE_DIMENSION:
        raise HTTPException(
            status_code=422,
            detail={
                "error_code": "IMAGE_RESOLUTION_TOO_LOW",
                "status": "rejected",
                "banner_title": "Image Resolution Below Minimum Requirement",
                "message": (
                    f"Uploaded image dimensions ({w}x{h} px) are below the minimum {MIN_IMAGE_DIMENSION}x{MIN_IMAGE_DIMENSION} px "
                    "threshold required prior to 256x256 dermoscopic preprocessing. "
                    "Next step: upload a suitable higher-resolution contact dermoscopic image."
                ),
                "recommended_next_step": "Use a suitable contact dermoscopic image (at least 128x128 px).",
                "rejected_predictions": True,
                "is_medical_diagnosis": False,
            },
        )

    return contents, pil_img

# Global cached PyTorch model and prototypes
_ENGINE_LOCK = threading.RLock()
_MODEL = None
_OOD_MODEL = None
_PROTOTYPES = None
_ACTIVE_ENGINE_MODE = None
_ENGINE_METADATA = {}
_INIT_COUNT = 0
_OOD_INVOCATIONS = 0
_CLF_INVOCATIONS = 0
_ENGINE_STATUS = {
    "model_loaded": False,
    "prototypes_loaded": False,
    "model_msg": "",
    "proto_msg": "",
    "engine_mode": "b5_baseline",
    "error": None,
}


def _build_model_metadata_payload(engine_mode: str, model=None, extra_meta: dict | None = None) -> dict:
    """Builds honest engine-aware provenance metadata for API responses, PDF dossiers, and React UI."""
    head_variant = getattr(model, "head_variant", "b5_cosine") if model is not None else "b5_cosine"
    if engine_mode == "a1_dual_research":
        meta = extra_meta or {}
        return {
            "engine_mode": "a1_dual_research",
            "is_dual_model": True,
            "ood_backbone_id": meta.get("ood_backbone_id", "b5_round11_f384"),
            "active_classifier_id": meta.get("active_classifier_id", "exp3_lpft_s34_domain_cbs_r2"),
            "backbone_label": "Exp 3 R2 Clf + B5 R11 OOD",
            "ood_backbone_label": "B5 Round 11 (Frozen 384-D + P1.1 Gate)",
            "classifier_label": "Exp 3 LP-FT + CBS Round 2 (320-D)",
            "embedding_space_label": "320-D Exp 3 / 384-D B5 OOD",
            "aggregation_label": "FedAvg + FedProx (mu=0.02)",
            "rounds_label": "2R LP-FT+CBS (R11 Base)",
            "pdf_spec_line": (
                "Dual-Model Architecture A1 (Research): Frozen B5 R11 f384 OOD Screening (P1.1) -> "
                "Exp 3 LP-FT + CBS R2 Classifier (FedAvg + FedProx mu=0.02, L2 clip C=1.0)."
            ),
            "pdf_audit_summary": (
                "Dual-Model Research Protocol (A1): OOD domain screening executes independently on frozen B5 Round 11 (384-D + P1.1); "
                "accepted images route to Exp 3 LP-FT + CBS Round 2 (FedAvg + FedProx mu=0.02, L2 norm clipping C=1.0, 2 rounds on R11 warmstart, "
                "zero Gaussian DP noise, no formal DP accountant). No new hospital training or held-out N=1,494/N=1,668 evaluation occurred; not clinically validated."
            ),
            "closed_set_note": "Closed-set 7-class prototype matching forces accepted scans into HAM10000 classes; Exp 3 R2 is a research candidate pending held-out test authorization.",
            "research_only": True,
            "clinical_validation": False,
        }

    is_p47 = head_variant != "b5_cosine" or _is_phase47_rollback()
    if is_p47:
        return {
            "engine_mode": "phase47_rollback",
            "is_dual_model": False,
            "ood_backbone_id": "phase47_f384",
            "active_classifier_id": "phase47_rollback",
            "backbone_label": "MobileViT-XS (Phase 47)",
            "ood_backbone_label": "Phase 47 MobileViT-XS",
            "classifier_label": "Phase 47 Recalibrated Prototypes",
            "embedding_space_label": "320-D L2-Norm Cosine",
            "aggregation_label": "FedAvg (Sample-Weighted)",
            "rounds_label": "5 Selected Rounds",
            "pdf_spec_line": (
                "Classification Methodology: Non-parametric nearest-centroid assignment in L2-normalized 320-D feature space.\n"
                "Feature Representation: MobileViT-XS Phase 47 rollback checkpoint with L2 clipping (C=1.0)."
            ),
            "pdf_audit_summary": (
                "Decentralized Federated Learning Protocol (Phase 47 Rollback): Zero raw images transmitted during training; "
                "no formal (epsilon, delta) DP guarantee claimed. Uploaded specimens execute ephemerally in RAM."
            ),
            "closed_set_note": "Closed-set 7-class prototype matching forces accepted scans into HAM10000 classes.",
            "research_only": True,
            "clinical_validation": False,
        }

    return {
        "engine_mode": "b5_baseline",
        "is_dual_model": False,
        "ood_backbone_id": "b5_round11_f384",
        "active_classifier_id": "exp_b5_l2_cosine_la_reg_12r_r11",
        "backbone_label": "MobileViT-XS (B5 R11)",
        "ood_backbone_label": "B5 Round 11 (Shared 384-D + P1.1 Gate)",
        "classifier_label": "B5 Round 11 W_norm Prototypes (320-D)",
        "embedding_space_label": "320-D L2-Norm Cosine",
        "aggregation_label": "FedAvg + FedProx (mu=0.01)",
        "rounds_label": "11 Selected Rounds",
        "pdf_spec_line": (
            "Classification Methodology: Non-parametric nearest-centroid assignment in L2-normalized 320-D feature space.\n"
            "Feature Representation: MobileViT-XS backbone trained under FedAvg + FedProx (mu=0.01) with L2 clipping (C=1.0).\n"
            "Class Centroids: Pre-aggregated prototype vectors across 4 simulated decentralized hospital nodes (256x256 [0,1])."
        ),
        "pdf_audit_summary": (
            "Decentralized Federated Learning Protocol: Patient dermoscopic scans remain strictly within each simulated partition "
            "(0 raw images transmitted during training). Local updates applied L2 gradient norm clipping (C = 1.0) under FedAvg + FedProx "
            "(mu = 0.01, selected Round 11); zero Gaussian DP noise or RDP privacy accountant is implemented, so no formal (epsilon, delta) "
            "privacy guarantee is claimed. Uploaded specimens execute ephemerally in RAM with zero temporary image files written to disk."
        ),
        "closed_set_note": "Closed-set 7-class prototype matching forces every accepted scan into HAM10000 classes; external non-HAM10000 accuracy is limited (B5 binary external range 55.5%-73.6%).",
        "research_only": True,
        "clinical_validation": False,
    }


def _load_engine_status():
    global _MODEL, _OOD_MODEL, _PROTOTYPES, _ENGINE_STATUS, _ACTIVE_ENGINE_MODE, _ENGINE_METADATA, _INIT_COUNT
    try:
        requested_mode = get_selected_engine_mode()
    except ValueError as exc:
        with _ENGINE_LOCK:
            _MODEL = None
            _OOD_MODEL = None
            _PROTOTYPES = None
            _ACTIVE_ENGINE_MODE = None
            _ENGINE_METADATA = {}
            _ENGINE_STATUS = {
                "model_loaded": False,
                "prototypes_loaded": False,
                "model_msg": str(exc),
                "proto_msg": "",
                "engine_mode": "invalid_config",
                "error": str(exc),
            }
            logger.error("Invalid engine configuration: %s", exc)
            return None, None, _ENGINE_STATUS

    with _ENGINE_LOCK:
        mode_changed = _ACTIVE_ENGINE_MODE is not None and _ACTIVE_ENGINE_MODE != requested_mode
        if _MODEL is None or _PROTOTYPES is None or mode_changed:
            if mode_changed:
                clear_a1_dual_engine_cache()
            if requested_mode == "a1_dual_research":
                _INIT_COUNT += 1
                try:
                    bundle = load_a1_dual_engine()
                    _OOD_MODEL = bundle["ood_model"]
                    _MODEL = bundle["clf_model"]
                    _PROTOTYPES = bundle["clf_prototypes"]
                    _ACTIVE_ENGINE_MODE = "a1_dual_research"
                    _ENGINE_METADATA = _build_model_metadata_payload("a1_dual_research", _MODEL, bundle["metadata"])
                    _ENGINE_METADATA["raw_meta"] = bundle["metadata"]
                    _ENGINE_STATUS = {
                        "model_loaded": True,
                        "prototypes_loaded": True,
                        "ood_model_loaded": True,
                        "model_msg": bundle["clf_msg"],
                        "proto_msg": bundle["proto_msg"],
                        "ood_msg": bundle["ood_msg"],
                        "engine_mode": "a1_dual_research",
                        "init_duration_ms": bundle["init_duration_ms"],
                        "error": None,
                    }
                    logger.info(
                        "Engine initialized: mode=a1_dual_research (OOD=B5_R11, Clf=%s, device=%s)",
                        _ENGINE_METADATA["active_classifier_id"],
                        get_device(),
                    )
                except Exception as exc:
                    clear_a1_dual_engine_cache()
                    _MODEL = None
                    _OOD_MODEL = None
                    _PROTOTYPES = None
                    _ACTIVE_ENGINE_MODE = "a1_dual_research"
                    _ENGINE_METADATA = {}
                    _ENGINE_STATUS = {
                        "model_loaded": False,
                        "prototypes_loaded": False,
                        "ood_model_loaded": False,
                        "model_msg": f"A1 dual engine initialization failed: {exc}",
                        "proto_msg": "",
                        "engine_mode": "a1_dual_research",
                        "error": str(exc),
                    }
                    logger.error("Fail-closed A1 dual engine initialization failure: %s", exc)
            else:
                _INIT_COUNT += 1
                m, m_msg = load_final_model()
                p, p_msg = load_federated_prototypes()
                m_ok = m is not None and isinstance(m_msg, str) and m_msg.startswith("Successfully loaded")
                p_ok = False
                if p is not None and isinstance(p_msg, str) and p_msg.startswith("Successfully loaded"):
                    import torch
                    p_ok = bool(torch.any(p != 0).item())
                _MODEL = m
                _OOD_MODEL = m
                _PROTOTYPES = p
                _ACTIVE_ENGINE_MODE = "b5_baseline"
                _ENGINE_METADATA = _build_model_metadata_payload("b5_baseline", m)
                _ENGINE_STATUS = {
                    "model_loaded": m_ok,
                    "prototypes_loaded": p_ok,
                    "ood_model_loaded": m_ok,
                    "model_msg": m_msg,
                    "proto_msg": p_msg,
                    "engine_mode": "b5_baseline",
                    "error": None if (m_ok and p_ok) else (m_msg or p_msg),
                }
                logger.info(
                    "Engine initialized: mode=b5_baseline (model_loaded=%s, prototypes_loaded=%s)",
                    m_ok,
                    p_ok,
                )
    return _MODEL, _PROTOTYPES, _ENGINE_STATUS


def get_ml_engine():
    """Returns loaded PyTorch model & prototypes; fails closed with HTTP 503 if artifacts or OOD engine are unavailable."""
    model, prototypes, st = _load_engine_status()
    if (
        model is None
        or prototypes is None
        or not st.get("model_loaded")
        or not st.get("prototypes_loaded")
        or not st.get("ood_model_loaded", st.get("model_loaded"))
    ):
        raise HTTPException(
            status_code=503,
            detail=(
                "Model weights, dual OOD backbone, or federated prototype artifacts are unavailable or failed integrity verification. "
                "Silent fallback to uninitialized weights or OOD bypass is disabled."
            ),
        )
    if _ACTIVE_ENGINE_MODE == "a1_dual_research":
        if _OOD_MODEL is None or next(_OOD_MODEL.parameters()).device != next(model.parameters()).device:
            raise HTTPException(
                status_code=503,
                detail="A1 dual-model engine OOD backbone is missing or device-mismatched; inference blocked.",
            )
    return model, prototypes

def pil_to_b64(pil_img: Image.Image) -> str:
    """Converts PIL Image to base64 PNG string."""
    buf = io.BytesIO()
    pil_img.save(buf, format="PNG")
    b64_str = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64_str}"

def _get_checkpoint_client_metadata():
    """Reads actual client sample counts and aggregation timestamp from active prototype checkpoint."""
    use_rollback = os.environ.get("DERMA_USE_PHASE47_ROLLBACK", "0").strip().lower() in ("1", "true", "yes")
    p47_candidates = [
        os.path.join(WORKSPACE_ROOT, "experiments", "ham10000_phase47_recovery", "checkpoints", "phase47_federated_prototypes.pt"),
        os.path.join(WORKSPACE_ROOT, "checkpoints", "phase47_federated_prototypes.pt"),
    ]
    proto_override = os.environ.get("DERMA_B5_PROTO_PATH", "").strip()
    proto_candidates = (
        p47_candidates
        if use_rollback
        else (
            [proto_override]
            if proto_override
            else [os.path.join(WORKSPACE_ROOT, "checkpoints", "phase_b_exp_b5", "prototypes_b5_round11.pt")]
        )
    )
    counts_by_client = {}
    last_sync_ts = None

    for p in proto_candidates:
        if os.path.exists(p):
            try:
                import torch
                mtime = os.path.getmtime(p)
                last_sync_ts = datetime.datetime.fromtimestamp(mtime, tz=datetime.timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
                ckpt_data = torch.load(p, map_location="cpu", weights_only=False)
                if isinstance(ckpt_data, dict) and "client_counts" in ckpt_data:
                    for cid, cdict in ckpt_data["client_counts"].items():
                        counts_by_client[cid] = int(sum(cdict.values()))
                break
            except Exception:
                logger.exception("Failed reading prototype checkpoint metadata.")

    return counts_by_client, last_sync_ts

@public_router.get("/health")
def health_check():
    """Public non-sensitive health check validating ML model engine and OOD gate readiness."""
    try:
        ood_status = _sanitize_public_ood_status(get_ood_gate_status())
        model, prototypes, st = _load_engine_status()
        engine_mode = st.get("engine_mode", "b5_baseline")
        is_prod = _is_production_mode()

        if engine_mode == "invalid_config":
            return {
                "status": "degraded_invalid_engine_config",
                "model_ready": False,
                "ood_ready": bool(ood_status.get("gate_active")),
                "engine_mode": engine_mode,
                "auth_mode": os.environ.get("DERMA_AUTH_MODE", "api_key").strip().lower() or "api_key",
                "auth_required": _is_api_key_required(),
                "model_loaded": False,
                "prototypes_loaded": False,
                "model": "Unavailable (invalid DERMA_CLASSIFIER_BACKEND configuration)",
                "ood_gate": ood_status,
                "detail": "Unsupported engine identifier configured." if is_prod else (st.get("error") or "Unsupported engine identifier configured."),
            }

        if not st["model_loaded"] or not st["prototypes_loaded"] or model is None or prototypes is None:
            return {
                "status": "degraded_missing_artifacts",
                "model_ready": False,
                "ood_ready": bool(ood_status.get("gate_active")),
                "engine_mode": engine_mode,
                "auth_mode": os.environ.get("DERMA_AUTH_MODE", "api_key").strip().lower() or "api_key",
                "auth_required": _is_api_key_required(),
                "is_dual_model": (engine_mode == "a1_dual_research"),
                "model_loaded": st["model_loaded"],
                "prototypes_loaded": st["prototypes_loaded"],
                "model": "Unavailable (missing, corrupted, or hash-mismatched checkpoint artifacts)",
                "ood_gate": ood_status,
                "detail": (
                    "Required model checkpoint and/or prototype weights are unavailable. Inference endpoints return HTTP 503."
                    if is_prod
                    else (
                        st.get("error")
                        or "Required model checkpoint and/or prototype weights are unavailable or unreadable. Inference endpoints return HTTP 503."
                    )
                ),
            }

        head_variant = getattr(model, "head_variant", "phase47_bn")
        meta = _ENGINE_METADATA or _build_model_metadata_payload(engine_mode, model)
        if engine_mode == "a1_dual_research":
            model_label = "MobileViT-XS A1 Dual Research (OOD: B5 Round 11 f384 | Clf: Exp 3 LP-FT + CBS Round 2 z320)"
        elif head_variant == "b5_cosine":
            model_label = "MobileViT-XS (Phase B exp_b5 Round 11 — 256x256 [0,1] + Cosine Prototypes)"
        else:
            model_label = "MobileViT-XS (Phase 47 Rollback Baseline)"

        if ood_status.get("gate_enabled") and ood_status.get("mode") == "strict" and not ood_status.get("gate_active"):
            return {
                "status": "degraded_ood_unavailable",
                "model_ready": True,
                "ood_ready": False,
                "engine_mode": engine_mode,
                "auth_mode": os.environ.get("DERMA_AUTH_MODE", "api_key").strip().lower() or "api_key",
                "auth_required": _is_api_key_required(),
                "is_dual_model": bool(meta.get("is_dual_model")),
                "ood_backbone_id": meta.get("ood_backbone_id"),
                "active_classifier_id": meta.get("active_classifier_id"),
                "model": model_label,
                "head_variant": head_variant,
                "model_frozen": True,
                "trainable_params": 0,
                "prototypes_shape": list(prototypes.shape),
                "num_classes": 7,
                "ood_gate": ood_status,
                "model_metadata": meta,
                "detail": (
                    "OOD domain gate checkpoint or policy config is missing, unreadable, or invalid under strict mode. "
                    "Inference endpoints return HTTP 503 rather than silently bypassing domain validation."
                ),
            }
        return {
            "status": "online",
            "model_ready": True,
            "ood_ready": bool(ood_status.get("gate_active")) if ood_status.get("gate_enabled") else False,
            "engine_mode": engine_mode,
            "auth_mode": os.environ.get("DERMA_AUTH_MODE", "api_key").strip().lower() or "api_key",
            "auth_required": _is_api_key_required(),
            "is_dual_model": bool(meta.get("is_dual_model")),
            "ood_backbone_id": meta.get("ood_backbone_id"),
            "active_classifier_id": meta.get("active_classifier_id"),
            "model": model_label,
            "head_variant": head_variant,
            "model_frozen": True,
            "trainable_params": 0,
            "prototypes_shape": list(prototypes.shape),
            "num_classes": 7,
            "ood_gate": ood_status,
            "model_metadata": meta,
        }
    except Exception:
        logger.exception("Health check failed initializing ML engine.")
        raise HTTPException(
            status_code=500,
            detail="Internal diagnostic engine error during health verification."
        )

@public_router.get("/federated-status")
def get_federated_status():
    """
    Returns authentic federated network, client counts, and privacy status
    sourced directly from workspace config and the active prototype checkpoint.
    """
    try:
        import yaml
        config_path = os.path.join(WORKSPACE_ROOT, "config.yaml")
        cfg = {}
        if os.path.exists(config_path):
            try:
                with open(config_path, "r", encoding="utf-8") as f:
                    cfg = yaml.safe_load(f) or {}
            except Exception:
                logger.warning("Unable to parse config.yaml during status query.")

        dp_cfg = cfg.get("differential_privacy", {})
        counts_by_client, ckpt_mtime_str = _get_checkpoint_client_metadata()

        hospital_specs = [
            ("hospital_A", "Virtual Client A (Simulated)", "HAM10000 Simulated Partition A", "A", 812),
            ("hospital_B", "Virtual Client B (Simulated)", "HAM10000 Simulated Partition B", "B", 2090),
            ("hospital_C", "Virtual Client C (Simulated)", "HAM10000 Simulated Partition C", "C", 408),
            ("hospital_D", "Virtual Client D (Simulated)", "HAM10000 Simulated Partition D", "D", 3671),
        ]

        clients = []
        total_train_samples = 0
        for cid, cname, inst, part_letter, default_cnt in hospital_specs:
            sample_cnt = counts_by_client.get(cid, default_cnt)
            total_train_samples += sample_cnt
            clients.append({
                "id": cid,
                "name": cname,
                "institution": inst,
                "train_samples": sample_cnt,
                "partition": f"HAM10000 Partition {part_letter} ({sample_cnt:,} specimens)",
                "status": "Synchronized",
                "prototype_dim": 320,
                "raw_data_retention": "Local Premise Only (Zero Transmission)"
            })

        is_rollback = os.environ.get("DERMA_USE_PHASE47_ROLLBACK", "0").strip().lower() in ("1", "true", "yes")
        try:
            engine_mode = get_selected_engine_mode()
        except ValueError:
            engine_mode = "b5_baseline"

        if engine_mode == "a1_dual_research":
            coordinator_payload = {
                "name": "Federated Central Aggregator (Simulated Research A1)",
                "strategy": "FEDAVG + FEDPROX (mu=0.02 LP-FT + CBS alpha=0.40 on B5 R11 Warmstart)",
                "proximal_mu": 0.02,
                "rounds_completed": 2,
                "warmstart_rounds": 11,
                "total_training_samples": total_train_samples,
                "ood_backbone": "Frozen B5 Round 11 (384-D OOD + P1.1 Gate)",
                "prototype_checkpoint": "Exp 3 LP-FT + CBS Round 2 W_norm Prototypes (Research Candidate)",
                "embedding_dimension": 320,
                "cosine_scale": 16.0,
                "calibration_temperature": None,
            }
            dp_note = (
                "Dual-Model A1 Research Mode: OOD screening uses frozen B5 Round 11 (384-D + P1.1). "
                "Classification uses Exp 3 LP-FT + CBS Round 2 fine-tuned from B5 Round 11 across the 4 simulated HAM10000 partitions "
                "with L2 gradient norm clipping (C=1.0), zero Gaussian DP noise, and no formal DP accountant. "
                "No new independent hospital training or clinical validation occurred."
            )
        else:
            coordinator_payload = {
                "name": "Federated Central Aggregator (Simulated)",
                "strategy": "FEDAVG (Sample-Weighted)" if is_rollback else "FEDAVG + FEDPROX (mu=0.01)",
                "proximal_mu": 0.0 if is_rollback else 0.01,
                "rounds_completed": 5 if is_rollback else 11,
                "total_training_samples": total_train_samples,
                "prototype_checkpoint": (
                    "Phase 47 Recalibrated Federated Centroids"
                    if is_rollback
                    else "Phase B exp_b5 Round 11 W_norm Cosine Prototypes"
                ),
                "embedding_dimension": 320,
                "cosine_scale": 16.0,
                "calibration_temperature": 0.2257 if is_rollback else None,
            }
            dp_note = (
                "Both Phase 2 and B5 Round 11 training enforced L2 gradient norm clipping (C=1.0) without formal "
                "DP-SGD Gaussian noise or an RDP privacy accountant. Formal (epsilon, delta) differential privacy bounds are not claimed."
            )

        return {
            "status": "online",
            "is_simulation": True,
            "engine_mode": engine_mode,
            "is_dual_model": (engine_mode == "a1_dual_research"),
            "research_only": True,
            "clinical_validation": False,
            "coordinator": coordinator_payload,
            "clients": [
                {**c, "simulated": True} for c in clients
            ],
            "differential_privacy": {
                "dp_sgd_active": False,
                "dp_noise_active_in_b5": False,
                "client_level_clipping_active": True,
                "client_level_perturbation_available": False,
                "mechanism": "Client-level L2 gradient norm clipping (C=1.0); zero Gaussian DP noise and no formal sample-level DP accountant",
                "clip_norm": 1.0,
                "noise_multiplier": 0.0,
                "configured_noise_multiplier": float(dp_cfg.get("noise_multiplier", 0.01)),
                "noise_sigma_phase33": 0.0,
                "privacy_accountant": "Not Implemented",
                "formal_dp_guaranteed": False,
                "formal_epsilon": "Not Available",
                "formal_delta": "Not Available",
                "formal_epsilon_note": dp_note,
                "raw_images_transmitted": "0 Raw Patient Images Transmitted"
            },
            "synchronization": {
                "status": "Simulated Partition Snapshot",
                "last_sync_timestamp": ckpt_mtime_str or "Checkpoint Timestamp Unavailable",
                "connected_clients": len(clients),
                "total_clients": len(clients)
            }
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Unhandled failure building federated status telemetry.")
        raise HTTPException(
            status_code=500,
            detail="Internal telemetry service error."
        )


@public_router.get("/evaluation-summary")
def get_evaluation_summary():
    """
    Read-only endpoint serving verified held-out test evaluation metrics (N=1,494)
    for the ACTIVE production checkpoint (Phase B exp_b5 Round 11 by default, or
    Phase 47 when DERMA_USE_PHASE47_ROLLBACK=1), alongside clearly labeled historical
    baselines, validation round curve, and simulated 4-client HAM10000 partition counts.
    Never fabricates missing metrics.
    """
    import csv
    import json

    is_rollback = os.environ.get("DERMA_USE_PHASE47_ROLLBACK", "0").strip().lower() in ("1", "true", "yes")
    try:
        engine_mode = get_selected_engine_mode()
    except ValueError:
        engine_mode = "b5_baseline"

    if engine_mode == "a1_dual_research":
        exp3_eval_path = os.path.join(
            WORKSPACE_ROOT, "experiments", "phase12_accuracy_recovery", "exp3_lpft_s34_domain_cbs", "evaluation.json"
        )
        exp3_csv_path = os.path.join(
            WORKSPACE_ROOT, "experiments", "phase12_accuracy_recovery", "exp3_lpft_s34_domain_cbs", "training_log.csv"
        )
        client_dist_path = os.path.join(WORKSPACE_ROOT, "results", "ham10000_client_distribution.json")
        baseline_path = os.path.join(WORKSPACE_ROOT, "experiments", "ham10000_phase47_recovery", "metrics", "phase1_baseline_metrics.json")

        exp3_eval = {}
        if os.path.exists(exp3_eval_path):
            try:
                with open(exp3_eval_path, "r", encoding="utf-8") as f:
                    exp3_eval = json.load(f)
            except Exception:
                logger.exception("Unable to read Exp 3 evaluation.json")

        round_history = []
        if os.path.exists(exp3_csv_path):
            try:
                with open(exp3_csv_path, "r", encoding="utf-8") as f:
                    for row in csv.DictReader(f):
                        round_history.append({
                            "round": int(row["round"]),
                            "val_accuracy": float(row.get("val_acc", row.get("proto_acc", 0.0))),
                            "val_balanced_accuracy": float(row.get("val_bal_acc", row.get("proto_bal_acc", 0.0))),
                            "val_macro_f1": float(row.get("val_macro_f1", row.get("proto_macro_f1", 0.0))),
                            "val_loss": float(row.get("train_loss", 0.0)),
                        })
            except Exception:
                logger.exception("Unable to read Exp 3 training_log.csv")

        dataset_summary = None
        if os.path.exists(baseline_path):
            try:
                with open(baseline_path, "r", encoding="utf-8") as f:
                    dataset_summary = (json.load(f) or {}).get("section1_dataset")
            except Exception:
                pass

        client_distributions = None
        if os.path.exists(client_dist_path):
            try:
                with open(client_dist_path, "r", encoding="utf-8") as f:
                    client_distributions = json.load(f)
            except Exception:
                pass

        ham_val = exp3_eval.get("ham_val") or {}
        ext_val = exp3_eval.get("ext_val") or {}
        active_val_metrics = {
            "accuracy": ham_val.get("accuracy"),
            "overall_accuracy": ham_val.get("accuracy"),
            "balanced_accuracy": ham_val.get("balanced_accuracy"),
            "macro_precision": None,
            "macro_recall": None,
            "macro_f1": ham_val.get("macro_f1"),
            "weighted_f1": ham_val.get("weighted_f1"),
            "unique_predicted_classes": len([x for x in (ham_val.get("pred_counts") or []) if x > 0]) or 7,
            "per_class": ham_val.get("per_class"),
            "confusion_matrix": ham_val.get("confusion_matrix"),
            "best_round": 2,
            "total_rounds": len(round_history) or 5,
            "strategy": "FedAvg + FedProx (mu=0.02 LP-FT + CBS alpha=0.40 on B5 R11 Warmstart)",
            "input_config": "256x256_bicubic_[0,1]",
            "external_val_binary_accuracy": ext_val.get("binary_accuracy"),
        }
        return {
            "status": "research_validation_only",
            "available": bool(ham_val),
            "engine_mode": "a1_dual_research",
            "is_dual_model": True,
            "locked_test_evaluated": False,
            "active_checkpoint_id": "exp3_lpft_s34_domain_cbs_r2",
            "ood_backbone_id": "b5_round11_f384",
            "is_rollback": False,
            "class_order": CLASS_NAMES,
            "full_class_names": FULL_CLASS_NAMES,
            "active_test_metrics": None,
            "active_validation_metrics": active_val_metrics,
            "external_validation_metrics": ext_val,
            "report": {
                "active_checkpoint_id": "exp3_lpft_s34_domain_cbs_r2",
                "evaluation_split": "HAM10000_validation (N=1,540) — Held-Out Test (N=1,494) Intentionally Untouched",
                "model_architecture": "A1 Dual Research (OOD: B5 Round 11 f384 P1.1 | Classifier: Exp 3 LP-FT + CBS R2 z320)",
                "loss_strategy": active_val_metrics["strategy"],
                "best_round": 2,
                "total_rounds": active_val_metrics["total_rounds"],
                "confusion_matrix": ham_val.get("confusion_matrix"),
                "per_class": ham_val.get("per_class"),
                "locked_test_evaluated": False,
            },
            "round_history": round_history,
            "dataset_summary": dataset_summary,
            "client_distributions": client_distributions,
            "note": (
                "Dual-Model A1 Research Mode active: validation figures reflect HAM10000 Val (N=1,540) and "
                "Phase 2A External Val (N=421) only. Held-out HAM10000 Test (N=1,494) and phase2a_test (N=1,668) "
                "have NOT been evaluated and are intentionally untouched."
            ),
        }

    phase47_dir = os.path.join(WORKSPACE_ROOT, "experiments", "ham10000_phase47_recovery", "metrics")
    phase47_report_path = os.path.join(phase47_dir, "phase2_classification_report.json")
    phase47_csv_path = os.path.join(phase47_dir, "phase2_training_metrics.csv")
    baseline_path = os.path.join(phase47_dir, "phase1_baseline_metrics.json")

    b5_dir = os.path.join(WORKSPACE_ROOT, "experiments", "phase_b_accuracy_recovery")
    b5_test_path = os.path.join(b5_dir, "final_test_evaluation_exp_b5", "test_evaluation_results.json")
    b5_cfg_path = os.path.join(b5_dir, "exp_b5_l2_cosine_la_reg_12r", "config_and_metrics.json")
    b5_csv_path = os.path.join(b5_dir, "exp_b5_l2_cosine_la_reg_12r", "training_log.csv")

    client_dist_path = os.path.join(WORKSPACE_ROOT, "results", "ham10000_client_distribution.json")

    dataset_summary = None
    phase1_baseline = None
    if os.path.exists(baseline_path):
        try:
            with open(baseline_path, "r", encoding="utf-8") as f:
                bdata = json.load(f)
                dataset_summary = bdata.get("section1_dataset")
                s2 = bdata.get("section2_global_test_metrics")
                if isinstance(s2, dict):
                    phase1_baseline = s2
        except Exception:
            logger.exception("Unable to read phase1_baseline_metrics.json")

    client_distributions = None
    if os.path.exists(client_dist_path):
        try:
            with open(client_dist_path, "r", encoding="utf-8") as f:
                client_distributions = json.load(f)
        except Exception:
            logger.exception("Unable to read ham10000_client_distribution.json")

    phase47_report = None
    if os.path.exists(phase47_report_path):
        try:
            with open(phase47_report_path, "r", encoding="utf-8") as f:
                phase47_report = json.load(f)
                if phase1_baseline is None:
                    phase1_baseline = phase47_report.get("phase1_baseline_metrics")
        except Exception:
            logger.exception("Unable to read phase2_classification_report.json")

    if is_rollback:
        round_history = []
        if os.path.exists(phase47_csv_path):
            try:
                with open(phase47_csv_path, "r", encoding="utf-8") as f:
                    for row in csv.DictReader(f):
                        round_history.append({
                            "round": int(row["round"]),
                            "val_loss": float(row["val_loss"]),
                            "val_accuracy": float(row["val_accuracy"]),
                            "val_balanced_accuracy": float(row["val_balanced_accuracy"]),
                            "val_macro_f1": float(row["val_macro_f1"]),
                            "val_macro_precision": float(row["val_macro_precision"]),
                            "duration_seconds": float(row["duration_seconds"]),
                        })
            except Exception:
                logger.exception("Unable to read phase2_training_metrics.csv")

        if not phase47_report:
            return {
                "status": "unavailable",
                "available": False,
                "message": "Phase 47 rollback evaluation artifact not found on disk.",
                "class_order": CLASS_NAMES,
                "round_history": round_history,
                "dataset_summary": dataset_summary,
                "client_distributions": client_distributions,
            }

        p47_metrics = dict(phase47_report.get("phase2_recalibrated_test_metrics") or {})
        p47_metrics.setdefault("accuracy", p47_metrics.get("overall_accuracy"))
        p47_metrics["per_class"] = phase47_report.get("per_class")
        p47_metrics["confusion_matrix"] = phase47_report.get("confusion_matrix")
        p47_metrics["best_round"] = 5
        p47_metrics["total_rounds"] = len(round_history) or 5
        p47_metrics["strategy"] = "FedAvg (Sample-Weighted) + Recalibrated Cosine"
        p47_metrics["input_config"] = "224x224_bilinear_imagenet"

        return {
            "status": "success",
            "available": True,
            "active_checkpoint_id": "phase47_rollback",
            "is_rollback": True,
            "class_order": CLASS_NAMES,
            "full_class_names": FULL_CLASS_NAMES,
            "active_test_metrics": p47_metrics,
            "historical_phase47_test_metrics": phase47_report.get("phase2_recalibrated_test_metrics"),
            "report": {
                **phase47_report,
                "evaluation_split": "HAM10000_held_out_test (N=1,494)",
                "active_checkpoint_id": "phase47_rollback",
            },
            "round_history": round_history,
            "dataset_summary": dataset_summary,
            "client_distributions": client_distributions,
        }

    # Default Production Path: Phase B exp_b5 Round 11
    b5_test_data = None
    if os.path.exists(b5_test_path):
        try:
            with open(b5_test_path, "r", encoding="utf-8") as f:
                b5_test_data = json.load(f)
        except Exception:
            logger.exception("Unable to read test_evaluation_results.json")

    b5_cfg_data = None
    if os.path.exists(b5_cfg_path):
        try:
            with open(b5_cfg_path, "r", encoding="utf-8") as f:
                b5_cfg_data = json.load(f)
        except Exception:
            logger.exception("Unable to read config_and_metrics.json")

    round_history = []
    if os.path.exists(b5_csv_path):
        try:
            with open(b5_csv_path, "r", encoding="utf-8") as f:
                for row in csv.DictReader(f):
                    round_history.append({
                        "round": int(row["round"]),
                        "val_accuracy": float(row["proto_acc"]),
                        "val_balanced_accuracy": float(row["proto_bal_acc"]),
                        "val_macro_f1": float(row["proto_macro_f1"]),
                        "head_accuracy": float(row["head_acc"]),
                        "head_balanced_accuracy": float(row["head_bal_acc"]),
                        "head_macro_f1": float(row["head_macro_f1"]),
                    })
        except Exception:
            logger.exception("Unable to read exp_b5 training_log.csv")

    if not b5_test_data or "exp_b5_candidate_test" not in b5_test_data:
        return {
            "status": "unavailable",
            "available": False,
            "message": "Phase B Round 11 evaluation artifact not found on disk.",
            "class_order": CLASS_NAMES,
            "round_history": round_history,
            "dataset_summary": dataset_summary,
            "client_distributions": client_distributions,
        }

    b5_test = b5_test_data["exp_b5_candidate_test"]
    p47_hist = b5_test_data.get("phase47_baseline_test") or (
        phase47_report.get("phase2_recalibrated_test_metrics") if phase47_report else None
    )
    delta_vs_p47 = b5_test_data.get("delta_vs_phase47", {})
    meta = b5_test_data.get("metadata", {})

    active_test_metrics = {
        "accuracy": b5_test["accuracy"],
        "overall_accuracy": b5_test["accuracy"],
        "balanced_accuracy": b5_test["balanced_accuracy"],
        "macro_precision": b5_test["macro_precision"],
        "macro_recall": b5_test["macro_recall"],
        "macro_f1": b5_test["macro_f1"],
        "weighted_f1": b5_test["weighted_f1"],
        "unique_predicted_classes": b5_test.get("unique_predicted_classes", 7),
        "per_class": b5_test.get("per_class"),
        "confusion_matrix": b5_test.get("confusion_matrix"),
        "prediction_distribution": b5_test.get("prediction_distribution"),
        "best_round": int(meta.get("best_val_round", (b5_cfg_data or {}).get("best_round", 11))),
        "total_rounds": int((b5_cfg_data or {}).get("num_rounds", len(round_history) or 12)),
        "strategy": "FedAvg + FedProx (mu=0.01) + Logit-Adjusted Cosine + Reg",
        "input_config": meta.get("input_config", "256x256_bicubic_[0,1]"),
    }

    report_payload = {
        "active_checkpoint_id": "exp_b5_l2_cosine_la_reg_12r_r11",
        "evaluation_split": b5_test_data.get("evaluation_split", "HAM10000_held_out_test (N=1,494)"),
        "model_architecture": "MobileViT-XS (cvnets_in1k pretrained) + LayerNorm 320-D L2-Normalized Cosine Prototypes (B5 Round 11)",
        "embedding_dimension": 320,
        "cosine_scale": 16.0,
        "loss_strategy": "FedAvg + FedProx (mu=0.01) + Logit-Adjusted Cosine + Reg",
        "best_round": active_test_metrics["best_round"],
        "total_rounds": active_test_metrics["total_rounds"],
        "phase1_baseline_metrics": phase1_baseline,
        "historical_phase47_test_metrics": p47_hist,
        "active_test_metrics": active_test_metrics,
        "per_class": b5_test.get("per_class"),
        "confusion_matrix": b5_test.get("confusion_matrix"),
        "improvements_vs_phase47": {
            "accuracy_gain": delta_vs_p47.get("accuracy_delta"),
            "balanced_accuracy_gain": delta_vs_p47.get("balanced_accuracy_delta"),
            "macro_f1_gain": delta_vs_p47.get("macro_f1_delta"),
        },
        "metadata": meta,
    }

    return {
        "status": "success",
        "available": True,
        "active_checkpoint_id": "exp_b5_l2_cosine_la_reg_12r_r11",
        "is_rollback": False,
        "class_order": CLASS_NAMES,
        "full_class_names": FULL_CLASS_NAMES,
        "active_test_metrics": active_test_metrics,
        "historical_phase47_test_metrics": p47_hist,
        "report": report_payload,
        "round_history": round_history,
        "dataset_summary": dataset_summary,
        "client_distributions": client_distributions,
    }

def _build_requisition_id(timestamp: str, pred_idx: int) -> str:
    """Constructs deterministic clinical requisition identifier from timestamp & class index."""
    clean_ts = re.sub(r"[^0-9]", "", str(timestamp))[:14]
    return f"DF-{clean_ts}-R{int(pred_idx)}"


def _sanitize_meta_text(value: str | None, max_len: int = 32) -> str | None:
    """Strips unexpected characters from optional client-supplied requisition metadata."""
    if not value:
        return None
    cleaned = re.sub(r"[^A-Za-z0-9\-: ]", "", str(value)).strip()[:max_len]
    return cleaned or None


def _extract_shared_384_and_320(model, input_tensor):
    """Single MobileViT-XS backbone pass producing both 384-D OOD features and exact 320-D features."""
    import torch

    device = next(model.parameters()).device
    x = input_tensor.to(device)
    model.eval()
    with torch.no_grad():
        if hasattr(model, "backbone") and hasattr(model, "proj"):
            feat_map = model.backbone.forward_features(x)
            f384 = model.backbone.forward_head(feat_map, pre_logits=True)
            z320 = model.proj(f384)
            return f384, z320
        _, z320 = model(x, return_features=True)
        return None, z320


def _extract_ood_f384_only(ood_model, input_tensor):
    """Extracts 384-D OOD feature vector cleanly from isolated OOD backbone without invoking classifier head."""
    global _OOD_INVOCATIONS
    import torch

    device = next(ood_model.parameters()).device
    x = input_tensor.to(device)
    ood_model.eval()
    with torch.inference_mode():
        if hasattr(ood_model, "backbone") and hasattr(ood_model.backbone, "forward_features"):
            feat_map = ood_model.backbone.forward_features(x)
            f384 = ood_model.backbone.forward_head(feat_map, pre_logits=True)
            if not isinstance(f384, torch.Tensor) or f384.ndim != 2 or f384.shape[1] != 384 or not torch.isfinite(f384).all():
                return None
            with _ENGINE_LOCK:
                _OOD_INVOCATIONS += 1
            return f384
    return None


def _extract_classifier_z320_only(clf_model, input_tensor):
    """Extracts 320-D classification embedding cleanly from Exp 3 / active classifier (never called on Zone 1)."""
    global _CLF_INVOCATIONS
    import torch

    device = next(clf_model.parameters()).device
    x = input_tensor.to(device)
    clf_model.eval()
    with torch.inference_mode():
        _, z320 = clf_model(x, return_features=True)
    if not isinstance(z320, torch.Tensor) or z320.ndim != 2 or z320.shape[1] != 320 or not torch.isfinite(z320).all():
        raise HTTPException(
            status_code=503,
            detail="Classifier failed extracting finite 320-D feature representation.",
        )
    with _ENGINE_LOCK:
        _CLF_INVOCATIONS += 1
    return z320


def _compute_advisory_image_quality(pil_img: Image.Image) -> dict:
    """Computes purely advisory capture-quality observations without blocking valid dark tones or gel glare."""
    import numpy as np

    sample = pil_img.resize((128, 128), Image.Resampling.BILINEAR)
    arr = np.asarray(sample, dtype=np.float32)
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    mean_lum = float(lum.mean())
    dark_frac = float((lum < 20.0).mean())
    bright_frac = float((lum > 245.0).mean())
    gx = np.abs(np.diff(lum, axis=1)).mean()
    gy = np.abs(np.diff(lum, axis=0)).mean()
    clarity_index = float(0.5 * (gx + gy))

    advisories = []
    if clarity_index < 3.5:
        advisories.append("Soft focus or potential blur detected — verify optical clarity visually.")
    if mean_lum < 45.0 or dark_frac > 0.65:
        advisories.append("Low luminance detected (may occur naturally in darkly pigmented skin or heavy vignetting).")
    if mean_lum > 215.0 or bright_frac > 0.40:
        advisories.append("High brightness or specular glare detected (may reflect normal immersion gel highlights).")

    return {
        "is_blocking": False,
        "width": int(pil_img.size[0]),
        "height": int(pil_img.size[1]),
        "mean_luminance": round(mean_lum, 2),
        "clarity_gradient_index": round(clarity_index, 2),
        "advisories": advisories,
        "disclaimer": "Advisory image clarity metrics only; does not block inputs or establish clinical/dermoscopic suitability.",
    }


def _enforce_strict_ood_policy(ood_cfg: dict, domain_validation: dict) -> None:
    """Central fail-closed strict gate blocking Zone 1 (OOD) and Zone 2 (Clinical/Borderline) before inference."""
    if ood_cfg.get("mode") != "strict":
        return
    if domain_validation.get("status") == "unavailable" or not domain_validation.get("gate_active"):
        raise HTTPException(
            status_code=503,
            detail="OOD domain verification failed or is unavailable; inference blocked safely.",
        )
    if domain_validation.get("zone") in (1, 2):
        raise HTTPException(
            status_code=422,
            detail=build_ood_rejection_detail(domain_validation),
        )


def _extract_features_and_enforce_ood(model, prototypes, input_tensor, pil_img):
    """
    Canonical shared pre-inference gate across /api/analyze, /api/explain, and /api/report.
    - When active engine is `a1_dual_research`:
      1) Extract f384 strictly from frozen B5 R11 `_OOD_MODEL`.
      2) Enforce P1.1 strict OOD gate BEFORE touching Exp 3 classifier (HTTP 503 missing/fail, HTTP 422 Zone 1).
      3) Only if Zone 2/3 (or non-strict), run Exp 3 classifier `model` for z320 + prototype distances.
    - When active engine is `b5_baseline` (default): executes preserved single-backbone B5 path.
    Returns (inferred_idx, distances_np, domain_validation, feat_ms).
    """
    global _OOD_INVOCATIONS, _CLF_INVOCATIONS
    import numpy as np
    import torch
    from utils.explainability import predict_with_federated_prototypes

    ood_cfg = get_ood_runtime_config()
    is_a1 = (_ACTIVE_ENGINE_MODE == "a1_dual_research") and (_OOD_MODEL is not None) and (_OOD_MODEL is not model)

    if is_a1:
        ood_model = _OOD_MODEL
        if ood_cfg["enabled"]:
            if ood_cfg["mode"] == "strict":
                ood_status = get_ood_gate_status()
                if ood_status.get("status") != "ready" or not ood_status.get("gate_active"):
                    raise HTTPException(
                        status_code=503,
                        detail="OOD domain safety gate artifacts or configuration are unavailable; inference blocked rather than bypassing validation.",
                    )
            t_feat_start = time.perf_counter()
            f384 = _extract_ood_f384_only(ood_model, input_tensor)
            if f384 is None:
                if ood_cfg["mode"] == "strict":
                    raise HTTPException(
                        status_code=503,
                        detail="OOD safety gate unavailable: B5 OOD backbone failed extracting valid 384-D features.",
                    )
                domain_validation = {
                    "gate_enabled": True,
                    "gate_active": False,
                    "mode": ood_cfg["mode"],
                    "status": "unavailable",
                    "zone": None,
                    "predicted_domain": None,
                    "display_warning": True,
                    "strict_blocking_active": False,
                    "banner_title": "OOD Safety Gate Unavailable",
                    "user_message": "OOD backbone failed extracting 384-D features.",
                    "error_reason": "OOD feature extraction failure",
                    "is_medical_diagnosis": False,
                }
            else:
                domain_validation = evaluate_ood_gate_from_f384(pil_img, f384)

            _enforce_strict_ood_policy(ood_cfg, domain_validation)
            features = _extract_classifier_z320_only(model, input_tensor)
            t_feat_end = time.perf_counter()
        else:
            t_feat_start = time.perf_counter()
            features = _extract_classifier_z320_only(model, input_tensor)
            t_feat_end = time.perf_counter()
            domain_validation = disabled_domain_validation_payload()

        device = features.device
        proto = prototypes.to(device)
        feat_norm = torch.nn.functional.normalize(features, p=2, dim=1)
        proto_norm = torch.nn.functional.normalize(proto, p=2, dim=1)
        distances = torch.cdist(feat_norm, proto_norm).squeeze(0).cpu().numpy()
        inferred_idx = int(np.argmin(distances))
        return inferred_idx, distances, domain_validation, (t_feat_end - t_feat_start) * 1000.0

    if ood_cfg["enabled"]:
        if ood_cfg["mode"] == "strict":
            ood_status = get_ood_gate_status()
            if ood_status.get("status") != "ready" or not ood_status.get("gate_active"):
                raise HTTPException(
                    status_code=503,
                    detail="OOD domain safety gate artifacts or configuration are unavailable; inference blocked rather than bypassing validation.",
                )

        t_feat_start = time.perf_counter()
        f384, features = _extract_shared_384_and_320(model, input_tensor)
        with _ENGINE_LOCK:
            _OOD_INVOCATIONS += 1
        if f384 is None:
            if ood_cfg["mode"] == "strict":
                raise HTTPException(
                    status_code=503,
                    detail="OOD safety gate unavailable: active backbone does not expose 384-D features.",
                )
            domain_validation = {
                "gate_enabled": True,
                "gate_active": False,
                "mode": ood_cfg["mode"],
                "status": "unavailable",
                "zone": None,
                "predicted_domain": None,
                "display_warning": True,
                "strict_blocking_active": False,
                "banner_title": "OOD Safety Gate Unavailable",
                "user_message": "Active model architecture does not expose 384-D backbone features required by the OOD gate.",
                "error_reason": "Incompatible backbone architecture",
                "is_medical_diagnosis": False,
            }
        else:
            domain_validation = evaluate_ood_gate_from_f384(pil_img, f384)
        t_feat_end = time.perf_counter()

        _enforce_strict_ood_policy(ood_cfg, domain_validation)

        with _ENGINE_LOCK:
            _CLF_INVOCATIONS += 1
        device = features.device
        proto = prototypes.to(device)
        feat_norm = torch.nn.functional.normalize(features, p=2, dim=1)
        proto_norm = torch.nn.functional.normalize(proto, p=2, dim=1)
        distances = torch.cdist(feat_norm, proto_norm).squeeze(0).cpu().numpy()
        inferred_idx = int(np.argmin(distances))
        return inferred_idx, distances, domain_validation, (t_feat_end - t_feat_start) * 1000.0

    t_feat_start = time.perf_counter()
    inferred_idx, distances, _ = predict_with_federated_prototypes(model, input_tensor, prototypes)
    with _ENGINE_LOCK:
        _CLF_INVOCATIONS += 1
    t_feat_end = time.perf_counter()
    return inferred_idx, distances, disabled_domain_validation_payload(), (t_feat_end - t_feat_start) * 1000.0


@protected_router.post("/analyze")
async def analyze_image(request: Request, file: UploadFile = File(...)):
    """
    Executes non-parametric federated prototype inference on uploaded dermoscopic image.
    Runs the frozen P1.1 384-D OOD domain gate before centroid matching (HTTP 422 on Zone 1 in strict mode).
    Returns canonical prototype prediction, Euclidean distances, rankings, proximity, margin,
    domain validation status, and timing.
    """
    try:
        t_total_start = time.perf_counter()

        # 1. Stream-validate upload (<= 10 MB, magic bytes, verified JPEG/PNG/WEBP, >= 128px) BEFORE model checks
        t_prep_start = time.perf_counter()
        _, pil_img = await read_validated_image_upload(request, file)
        model, prototypes = get_ml_engine()

        from utils.explainability import compute_canonical_prototype_metrics
        from utils.preprocessing import preprocess_uploaded_image

        input_tensor, _ = preprocess_uploaded_image(pil_img)
        t_prep_end = time.perf_counter()

        # 2. Extract shared 384-D/320-D features & enforce OOD domain gate before returning/computing predictions
        t_proto_start = time.perf_counter()
        pred_idx, dists, domain_validation, raw_feat_ms = _extract_features_and_enforce_ood(
            model, prototypes, input_tensor, pil_img
        )
        metrics = compute_canonical_prototype_metrics(dists, pred_class_idx=pred_idx)
        t_proto_end = time.perf_counter()

        t_total_end = time.perf_counter()

        prep_ms = round((t_prep_end - t_prep_start) * 1000, 2)
        feat_ms = round(raw_feat_ms, 2)
        proto_ms = round(max(0.0, (t_proto_end - t_proto_start) * 1000 - raw_feat_ms), 2)
        total_ms = round((t_total_end - t_total_start) * 1000, 2)
        gate_ms = float(domain_validation.get("gate_latency_ms") or 0.0)

        logger.info(
            "Inference timing: Preprocess=%.2fms FeatExtract=%.2fms Gate=%.2fms ProtoMatch=%.2fms Total=%.2fms",
            prep_ms, feat_ms, gate_ms, proto_ms, total_ms
        )

        # Base64 raw un-mirrored thumbnail for frontend viewport display
        thumb_b64 = pil_to_b64(pil_img)
        safe_filename = os.path.basename(file.filename or "specimen.jpg")
        timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        report_id = _build_requisition_id(timestamp, metrics["pred_class_idx"])
        active_meta = _ENGINE_METADATA or _build_model_metadata_payload(_ACTIVE_ENGINE_MODE or "b5_baseline", model)

        response_payload = {
            "status": "success",
            "filename": safe_filename,
            "pred_class_idx": metrics["pred_class_idx"],
            "pred_code": metrics["pred_code"],
            "pred_full": metrics["pred_full"],
            "pred_dist": metrics["pred_dist"],
            "distances": metrics["distances"],
            "sorted_idxs": metrics["sorted_idxs"],
            "rankings": metrics["rankings"],
            "relative_proximity": metrics["relative_proximity"],
            "relative_similarity": metrics["relative_proximity"],  # Legacy field alias
            "separation_margin": metrics["separation_margin"],
            "target_layer": metrics["target_layer"],
            "domain_validation": domain_validation,
            "quality_advisory": _compute_advisory_image_quality(pil_img),
            "report_id": report_id,
            "image_b64": thumb_b64,
            "timestamp": timestamp,
            "timings": {
                "preprocessing_ms": prep_ms,
                "feature_extraction_ms": feat_ms,
                "ood_gate_ms": gate_ms,
                "prototype_matching_ms": proto_ms,
                "total_inference_ms": total_ms
            },
            "engine_mode": active_meta.get("engine_mode", "b5_baseline"),
            "is_dual_model": bool(active_meta.get("is_dual_model", False)),
            "ood_backbone_id": active_meta.get("ood_backbone_id"),
            "active_classifier_id": active_meta.get("active_classifier_id"),
            "model_metadata": active_meta,
        }

        auth_user = getattr(request.state, "user", None)
        if isinstance(auth_user, dict) and auth_user.get("id") is not None:
            try:
                record_user_analysis(int(auth_user["id"]), response_payload)
            except Exception:
                logger.exception("Failed persisting authenticated user analysis history metadata.")

        return response_payload
    except HTTPException:
        raise
    except Exception:
        logger.exception("Unhandled inference exception on /api/analyze")
        raise HTTPException(
            status_code=500,
            detail="Internal diagnostic processing error. Please verify your specimen and try again."
        )

@protected_router.post("/explain")
async def explain_image(
    request: Request,
    file: UploadFile = File(...),
    pred_class_idx: int = Form(None)
):
    """
    Executes Prototype-based Grad-CAM Heatmap generation on MobileViT spatial feature maps.
    Returns un-mirrored original, heatmap, and overlay images aligned to original aspect ratio
    along with canonical prototype metrics, rankings, and patient guidance.
    """
    try:
        if pred_class_idx is not None and not (0 <= pred_class_idx < len(CLASS_NAMES)):
            raise HTTPException(
                status_code=400,
                detail=f"Invalid parameter: pred_class_idx must be between 0 and {len(CLASS_NAMES) - 1}."
            )

        _, pil_img = await read_validated_image_upload(request, file)
        model, prototypes = get_ml_engine()
        from utils.explainability import compute_canonical_prototype_metrics, generate_gradcam
        from utils.preprocessing import preprocess_uploaded_image

        input_tensor, _ = preprocess_uploaded_image(pil_img)

        inferred_idx, distances, domain_validation, _ = _extract_features_and_enforce_ood(
            model, prototypes, input_tensor, pil_img
        )

        target_idx = int(pred_class_idx) if pred_class_idx is not None else int(inferred_idx)

        # Canonical ranking order is always anchored to true prototype distances;
        # target_idx selects the Grad-CAM focus class.
        canonical_metrics = compute_canonical_prototype_metrics(distances, pred_class_idx=target_idx)

        # Generate un-mirrored, aspect-aligned Grad-CAM via original PIL ROI unpadding
        gradcam_res = generate_gradcam(
            model,
            input_tensor,
            prototypes,
            pred_class_idx=target_idx,
            orig_pil=pil_img,
        )

        pred_code = canonical_metrics["pred_code"]
        pred_full = canonical_metrics["pred_full"]
        pred_dist = canonical_metrics["pred_dist"]

        orig_b64 = pil_to_b64(gradcam_res["orig_pil"])
        heatmap_b64 = pil_to_b64(gradcam_res["heatmap_pil"])
        overlay_b64 = pil_to_b64(gradcam_res["overlay_pil"])

        # Clinical explanation helpers
        patient_explanation = PATIENT_EXPLANATIONS.get(pred_code, "Lesion analysis complete. Professional evaluation recommended.")
        next_steps = NEXT_STEPS_GUIDANCE.get(pred_code, ["Consult a qualified healthcare provider for clinical evaluation."])
        active_meta = _ENGINE_METADATA or _build_model_metadata_payload(_ACTIVE_ENGINE_MODE or "b5_baseline", model)

        return {
            "status": "success",
            "pred_class_idx": canonical_metrics["pred_class_idx"],
            "pred_code": pred_code,
            "pred_full": pred_full,
            "pred_dist": pred_dist,
            "distances": canonical_metrics["distances"],
            "sorted_idxs": canonical_metrics["sorted_idxs"],
            "rankings": canonical_metrics["rankings"],
            "relative_proximity": canonical_metrics["relative_proximity"],
            "relative_similarity": canonical_metrics["relative_proximity"],
            "separation_margin": canonical_metrics["separation_margin"],
            "target_layer": gradcam_res.get("target_layer", GRADCAM_TARGET_LAYER_NAME),
            "domain_validation": domain_validation,
            "orig_image_b64": orig_b64,
            "heatmap_b64": heatmap_b64,
            "overlay_b64": overlay_b64,
            "patient_explanation": patient_explanation,
            "next_steps": next_steps,
            "engine_mode": active_meta.get("engine_mode", "b5_baseline"),
            "is_dual_model": bool(active_meta.get("is_dual_model", False)),
            "ood_backbone_id": active_meta.get("ood_backbone_id"),
            "active_classifier_id": active_meta.get("active_classifier_id"),
            "model_metadata": active_meta,
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Unhandled Grad-CAM explainability exception on /api/explain")
        raise HTTPException(
            status_code=500,
            detail="Internal explainability generation error. Please retry."
        )

@protected_router.post("/report")
async def generate_report(
    request: Request,
    file: UploadFile = File(...),
    timestamp: str = Form(None),
    report_id: str = Form(None),
    include_gradcam: bool = Form(True),
):
    """
    Executes in-memory PDF report generation pipeline (`utils/pdf_generator.py`)
    using the canonical prototype calculation core and optional session timestamp/ID
    so Dossier UI and exported PDF match identically.
    Returns application/pdf byte stream (`derma_fed_analysis_report.pdf`).
    """
    try:
        contents, pil_img = await read_validated_image_upload(request, file)
        model, prototypes = get_ml_engine()
        from utils.explainability import compute_canonical_prototype_metrics, generate_gradcam
        from utils.pdf_generator import generate_analysis_report_pdf
        from utils.preprocessing import preprocess_uploaded_image

        input_tensor, _ = preprocess_uploaded_image(pil_img)
        pred_idx, distances, domain_validation, _ = _extract_features_and_enforce_ood(
            model, prototypes, input_tensor, pil_img
        )

        gradcam_res = (
            generate_gradcam(
                model,
                input_tensor,
                prototypes,
                pred_class_idx=pred_idx,
                orig_pil=pil_img,
            )
            if include_gradcam
            else None
        )

        resolved_ts = _sanitize_meta_text(timestamp, 24) or datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        resolved_report_id = _sanitize_meta_text(report_id, 32) or _build_requisition_id(resolved_ts, pred_idx)
        safe_filename = os.path.basename(file.filename or "specimen.jpg")
        metrics = compute_canonical_prototype_metrics(distances, pred_class_idx=pred_idx)
        active_meta = _ENGINE_METADATA or _build_model_metadata_payload(_ACTIVE_ENGINE_MODE or "b5_baseline", model)

        pdf_bytes = generate_analysis_report_pdf(
            contents,
            safe_filename,
            metrics["pred_code"],
            metrics["pred_full"],
            metrics["pred_dist"],
            metrics["distances"],
            gradcam_res,
            resolved_ts,
            metrics=metrics,
            report_id=resolved_report_id,
            domain_validation=domain_validation,
            model_metadata=active_meta,
        )

        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": 'attachment; filename="derma_fed_analysis_report.pdf"'
            }
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("Unhandled PDF report generation exception on /api/report")
        raise HTTPException(
            status_code=500,
            detail="Internal dossier PDF generation error. Please retry."
        )


router.include_router(auth_router, prefix="/auth", tags=["authentication"])
router.include_router(public_router)
router.include_router(protected_router)
