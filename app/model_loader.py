from collections import OrderedDict
from functools import wraps
import hashlib
import logging
import os
import threading
import time

from utils.constants import CLASS_NAMES

logger = logging.getLogger("derma_fed.model_loader")

SUPPORTED_ENGINE_MODES = ("b5_baseline", "a1_dual_research")
DEFAULT_ENGINE_MODE = "b5_baseline"
EXPECTED_CLASSES = ["MEL", "NV", "BCC", "AKIEC", "BKL", "DF", "VASC"]

EXPECTED_PRODUCTION_ARTIFACT_SHA256 = {
    "model_b5_round11.pt": "c0852d515cd0698e6b7bcfc690dc11cc6b27067e431bbf6b1e83baebacc30db2",
    "prototypes_b5_round11.pt": "e8ed944db09da539fca56be2a05a9969213dfc09bfba3eca756435ba2eba7db0",
    "exp3_checkpoint.pt": "741c3776e975bff34fe7ae77f42c9addb87a15907b1c088cf241191c1422c56e",
}

_A1_LOADER_LOCK = threading.RLock()
_A1_CACHE = None
_DEVICE_LOCK = threading.RLock()
_CACHED_DEVICE = None


def _resource_cache(func):
    """Thread-safe drop-in resource cache decorator with `.clear()` (zero Streamlit dependency)."""
    lock = threading.RLock()
    sentinel = object()
    state = {"value": sentinel}

    @wraps(func)
    def wrapper(*args, **kwargs):
        if not args and not kwargs:
            with lock:
                if state["value"] is sentinel:
                    state["value"] = func()
                return state["value"]
        return func(*args, **kwargs)

    def clear():
        with lock:
            state["value"] = sentinel

    wrapper.clear = clear
    return wrapper


def get_device():
    """Lazily resolves PyTorch compute device without eagerly importing torch on startup."""
    global _CACHED_DEVICE
    with _DEVICE_LOCK:
        if _CACHED_DEVICE is None:
            import torch
            _CACHED_DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        return _CACHED_DEVICE


def __getattr__(name: str):
    """Lazily exposes optional `torch` / `DEVICE` attributes for backward compatibility & test patching."""
    if name == "torch":
        import torch
        globals()["torch"] = torch
        return torch
    if name == "DEVICE":
        dev = get_device()
        globals()["DEVICE"] = dev
        return dev
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")


def _sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _is_production_env() -> bool:
    return os.environ.get("DERMA_ENV", "development").strip().lower() == "production"


def _is_phase47_rollback_requested() -> bool:
    return os.environ.get("DERMA_USE_PHASE47_ROLLBACK", "0").strip().lower() in ("1", "true", "yes", "on")


def _is_phase47_rollback():
    if _is_production_env():
        return False
    return _is_phase47_rollback_requested()


def get_selected_engine_mode() -> str:
    """
    Resolves active backend engine selection explicitly:
      - `b5_baseline` (default when unset or empty)
      - `a1_dual_research` (explicit opt-in for isolated B5 OOD + Exp 3 Round 2 classification)
    Invalid values raise ValueError so startup/endpoints fail closed rather than silently switching models.
    """
    raw = os.environ.get("DERMA_CLASSIFIER_BACKEND", "").strip().lower()
    if not raw:
        return DEFAULT_ENGINE_MODE
    if raw not in SUPPORTED_ENGINE_MODES:
        raise ValueError(
            f"Unsupported DERMA_CLASSIFIER_BACKEND='{raw}'. Expected one of {SUPPORTED_ENGINE_MODES}."
        )
    return raw


def clear_a1_dual_engine_cache() -> None:
    """Clears cached A1 dual-engine bundle safely (used in tests and rollback switches)."""
    global _A1_CACHE
    with _A1_LOADER_LOCK:
        _A1_CACHE = None


def _is_strict_artifact_hash_enabled() -> bool:
    if _is_production_env():
        return True
    return os.environ.get("DERMA_STRICT_ARTIFACT_HASH", "true").strip().lower() in ("1", "true", "yes", "on")


def _model_candidate_paths() -> list[str]:
    override = os.environ.get("DERMA_B5_MODEL_PATH", "").strip()
    phase47_paths = [
        os.path.join("experiments", "ham10000_phase47_recovery", "checkpoints", "best_recalibrated_model.pt"),
        os.path.join("checkpoints", "best_recalibrated_model.pt"),
        os.path.join("checkpoints", "ham10000_phase24_calibration_backbone_best.pt"),
    ]
    if _is_phase47_rollback():
        return phase47_paths
    if override:
        return [override]
    return [os.path.join("checkpoints", "phase_b_exp_b5", "model_b5_round11.pt")]


def _proto_candidate_paths() -> list[str]:
    override = os.environ.get("DERMA_B5_PROTO_PATH", "").strip()
    phase47_proto_paths = [
        os.path.join("experiments", "ham10000_phase47_recovery", "checkpoints", "phase47_federated_prototypes.pt"),
        os.path.join("checkpoints", "phase47_federated_prototypes.pt"),
        os.path.join("experiments", "ham10000_phase33_federated_prototypes", "checkpoints", "phase33_federated_prototypes.pt"),
        os.path.join("experiments", "ham10000_phase36_gradcam", "metrics", "global_prototypes.pt"),
    ]
    if _is_phase47_rollback():
        return phase47_proto_paths
    if override:
        return [override]
    return [os.path.join("checkpoints", "phase_b_exp_b5", "prototypes_b5_round11.pt")]


def has_required_model_artifacts() -> tuple[bool, bool]:
    """Checks whether model and prototype checkpoints exist on disk without importing PyTorch."""
    has_model = any(os.path.exists(p) for p in _model_candidate_paths())
    has_proto = any(os.path.exists(p) for p in _proto_candidate_paths())
    return has_model, has_proto


@_resource_cache
def load_final_model():
    """
    Loads the active MobileViT-XS model checkpoint lazily:
    1. Checks checkpoint path existence BEFORE importing torch or MobileViT.
    2. Returns `(None, warning)` fail-closed when artifacts are absent (never initializes blank weights).
    """
    if _is_production_env() and _is_phase47_rollback_requested():
        err_msg = "Error: DERMA_USE_PHASE47_ROLLBACK is forbidden in production mode (fail-closed)."
        logger.error(err_msg)
        return None, err_msg

    candidate_paths = _model_candidate_paths()
    existing_paths = [p for p in candidate_paths if os.path.exists(p)]
    if not existing_paths:
        return None, "Warning: No valid model checkpoint found. Fail-closed: skipping blank MobileViT allocation."

    if _is_strict_artifact_hash_enabled() and not _is_phase47_rollback():
        expected_model_sha = EXPECTED_PRODUCTION_ARTIFACT_SHA256["model_b5_round11.pt"]
        primary_path = existing_paths[0]
        actual_sha = _sha256_file(primary_path)
        if actual_sha != expected_model_sha:
            err_msg = f"Error: SHA-256 integrity mismatch for B5 model checkpoint '{os.path.basename(primary_path)}'."
            logger.error("%s (expected=%s..., got=%s...)", err_msg, expected_model_sha[:12], actual_sha[:12])
            return None, err_msg

    import torch
    from models.lightweight_vit import get_lightweight_vit

    torch_mod = globals().get("torch", torch)
    device = get_device()
    model = None
    status_msg = ""
    loaded = False

    for ckpt_path in existing_paths:
        try:
            ckpt = torch_mod.load(ckpt_path, map_location=device, weights_only=False)
            if isinstance(ckpt, dict):
                if "model_state_dict" in ckpt:
                    state_dict = ckpt["model_state_dict"]
                elif "backbone_state_dict" in ckpt:
                    state_dict = ckpt["backbone_state_dict"]
                else:
                    state_dict = ckpt
            else:
                state_dict = ckpt

            cleaned_state = OrderedDict()
            for k, v in state_dict.items():
                key_name = k.replace("module.", "")
                cleaned_state[key_name] = v

            ckpt_variant = ckpt.get("head_variant") if isinstance(ckpt, dict) else None
            if ckpt_variant == "b5_cosine" or "cosine_weight" in cleaned_state:
                head_variant = "b5_cosine"
            else:
                head_variant = "phase47_bn"

            model = get_lightweight_vit(num_classes=7, pretrained=False, head_variant=head_variant)
            if head_variant == "b5_cosine" or "classifier.weight" in cleaned_state:
                model.load_state_dict(cleaned_state, strict=True)
            else:
                model.load_state_dict(cleaned_state, strict=False)

            status_msg = f"Successfully loaded model checkpoint ({head_variant}): '{ckpt_path}'"
            loaded = True
            break
        except Exception as e:
            status_msg = f"Error loading checkpoint '{ckpt_path}': {e}"

    if not loaded or model is None:
        return None, status_msg or "Warning: No valid model checkpoint found."

    # Freeze all parameters
    for param in model.parameters():
        param.requires_grad = False

    model.to(device)
    model.eval()
    return model, status_msg


@_resource_cache
def load_federated_prototypes():
    """
    Loads the active 320-D prototype matrix ([7, 320]) lazily:
    Checks checkpoint existence BEFORE importing torch or numpy.
    Returns `(None, warning)` fail-closed when artifacts are absent.
    """
    if _is_production_env() and _is_phase47_rollback_requested():
        err_msg = "Error: DERMA_USE_PHASE47_ROLLBACK is forbidden in production mode (fail-closed)."
        logger.error(err_msg)
        return None, err_msg

    candidate_paths = _proto_candidate_paths()
    existing_paths = [p for p in candidate_paths if os.path.exists(p)]
    if not existing_paths:
        return None, "Warning: Global prototype checkpoint not found. Fail-closed: skipping tensor allocation."

    if _is_strict_artifact_hash_enabled() and not _is_phase47_rollback():
        expected_proto_sha = EXPECTED_PRODUCTION_ARTIFACT_SHA256["prototypes_b5_round11.pt"]
        primary_path = existing_paths[0]
        actual_sha = _sha256_file(primary_path)
        if actual_sha != expected_proto_sha:
            err_msg = f"Error: SHA-256 integrity mismatch for B5 prototype checkpoint '{os.path.basename(primary_path)}'."
            logger.error("%s (expected=%s..., got=%s...)", err_msg, expected_proto_sha[:12], actual_sha[:12])
            return None, err_msg

    import numpy as np
    import torch

    torch_mod = globals().get("torch", torch)
    device = get_device()
    proto_tensor = None
    status_msg = ""

    for path in existing_paths:
        try:
            data = torch_mod.load(path, map_location=device, weights_only=False)
            if isinstance(data, dict):
                if "federated_prototypes" in data:
                    fp_val = data["federated_prototypes"]
                    if isinstance(fp_val, torch_mod.Tensor):
                        proto_tensor = fp_val.to(device).float()
                    else:
                        proto_tensor = torch_mod.tensor(np.array(fp_val), dtype=torch_mod.float32).to(device)
                elif "fed_prototypes" in data:
                    fp_dict = data["fed_prototypes"]
                    proto_arr = np.array([fp_dict[c] for c in range(7)], dtype=np.float32)
                    proto_tensor = torch_mod.tensor(proto_arr, dtype=torch_mod.float32).to(device)
                else:
                    proto_arr = np.array([data[c] for c in range(7)], dtype=np.float32)
                    proto_tensor = torch_mod.tensor(proto_arr, dtype=torch_mod.float32).to(device)
                status_msg = f"Successfully loaded federated prototypes from '{path}'"
                break
            elif isinstance(data, torch_mod.Tensor):
                proto_tensor = data.to(device).float()
                status_msg = f"Successfully loaded federated prototypes tensor from '{path}'"
                break
        except Exception as e:
            status_msg = f"Failed reading prototypes from '{path}': {e}"

    if proto_tensor is None:
        return None, status_msg or "Warning: Global prototype checkpoint could not be loaded."

    return proto_tensor, status_msg


@_resource_cache
def load_selected_model(model_name="Lightweight MobileViT"):
    """
    Backward compatibility loader for legacy code & test suites.
    """
    if "MobileViT" in model_name or "Lightweight" in model_name:
        return load_final_model()
    else:
        import torch
        from models.baseline_vit import get_baseline_vit

        torch_mod = globals().get("torch", torch)
        device = get_device()
        model = get_baseline_vit(num_classes=7)
        candidate_paths = [
            os.path.join("checkpoints", "exp1_vit_fedavg.pt"),
            os.path.join("checkpoints", "local_baseline_vit_test.pt"),
            os.path.join("checkpoints", "global_model.pt"),
            os.path.join("checkpoints", "best_model.pt"),
        ]
        loaded_path = None
        status_msg = ""
        for path in candidate_paths:
            if os.path.exists(path):
                try:
                    state_dict = torch_mod.load(path, map_location=device, weights_only=True)
                    model.load_state_dict(state_dict, strict=False)
                    loaded_path = path
                    status_msg = f"Successfully loaded checkpoint: '{path}'"
                    break
                except Exception as e:
                    status_msg = f"Failed loading '{path}': {e}"
        if loaded_path is None:
            status_msg = f"No pre-trained checkpoint found for '{model_name}'."
        model.to(device)
        model.eval()
        return model, status_msg


def _clean_state_dict(state_dict) -> OrderedDict:
    cleaned = OrderedDict()
    for k, v in state_dict.items():
        cleaned[k.replace("module.", "")] = v
    return cleaned


def load_a1_dual_engine(force_reload: bool = False) -> dict:
    """
    Thread-safe singleton loader for Architecture A1 (`a1_dual_research`):
      - `ood_model`: Frozen B5 Round 11 backbone for exact f384 OOD extraction
      - `clf_model`: Frozen Exp 3 LP-FT + CBS Round 2 classifier for z320 & Grad-CAM
      - `clf_prototypes`: Verified normalized [7, 320] Exp 3 prototypes

    Fails closed (raises RuntimeError/ValueError) on missing, corrupted, mismatched-hash,
    or device-incompatible artifacts. Never substitutes B5 for Exp 3 or silently bypasses checks.
    """
    global _A1_CACHE
    b5_model_path = (
        os.environ.get("DERMA_B5_MODEL_PATH", "").strip()
        or os.path.join("checkpoints", "phase_b_exp_b5", "model_b5_round11.pt")
    )
    b5_proto_path = (
        os.environ.get("DERMA_B5_PROTO_PATH", "").strip()
        or os.path.join("checkpoints", "phase_b_exp_b5", "prototypes_b5_round11.pt")
    )
    exp3_ckpt_path = (
        os.environ.get("DERMA_EXP3_CHECKPOINT_PATH", "").strip()
        or os.path.join("experiments", "phase12_accuracy_recovery", "exp3_lpft_s34_domain_cbs", "checkpoint.pt")
    )
    cache_key = (b5_model_path, b5_proto_path, exp3_ckpt_path, str(DEVICE))

    with _A1_LOADER_LOCK:
        if not force_reload and _A1_CACHE is not None and _A1_CACHE.get("cache_key") == cache_key:
            return _A1_CACHE

        t0 = time.perf_counter()
        if CLASS_NAMES != EXPECTED_CLASSES:
            raise ValueError(f"Canonical CLASS_NAMES mismatch: {CLASS_NAMES} != {EXPECTED_CLASSES}")

        for label, path in (
            ("B5 Round 11 OOD model", b5_model_path),
            ("B5 Round 11 prototypes", b5_proto_path),
            ("Exp 3 Round 2 checkpoint", exp3_ckpt_path),
        ):
            if not path or not os.path.exists(path):
                raise FileNotFoundError(f"Required A1 artifact missing ({label}): '{path}'")

        b5_sha = _sha256_file(b5_model_path)
        b5_proto_sha = _sha256_file(b5_proto_path)
        exp3_sha = _sha256_file(exp3_ckpt_path)

        if b5_sha != EXPECTED_PRODUCTION_ARTIFACT_SHA256["model_b5_round11.pt"]:
            raise ValueError(f"B5 Round 11 model SHA-256 mismatch: {b5_sha}")
        if b5_proto_sha != EXPECTED_PRODUCTION_ARTIFACT_SHA256["prototypes_b5_round11.pt"]:
            raise ValueError(f"B5 Round 11 prototypes SHA-256 mismatch: {b5_proto_sha}")
        if exp3_sha != EXPECTED_PRODUCTION_ARTIFACT_SHA256["exp3_checkpoint.pt"]:
            raise ValueError(f"Exp 3 Round 2 checkpoint SHA-256 mismatch: {exp3_sha}")

        # 1. Load frozen B5 Round 11 OOD backbone
        b5_ckpt = torch.load(b5_model_path, map_location=DEVICE, weights_only=False)
        if not isinstance(b5_ckpt, dict) or "model_state_dict" not in b5_ckpt:
            raise ValueError("Invalid B5 OOD checkpoint structure (missing model_state_dict).")
        if (
            b5_ckpt.get("head_variant") != "b5_cosine"
            or int(b5_ckpt.get("embed_dim", 0)) != 320
            or int(b5_ckpt.get("num_classes", 0)) != 7
        ):
            raise ValueError("B5 OOD checkpoint metadata mismatch.")

        ood_model = get_lightweight_vit(
            num_classes=7,
            pretrained=False,
            head_variant="b5_cosine",
        )
        ood_model.cosine_scale = float(b5_ckpt.get("cosine_scale", 16.0))
        ood_model.load_state_dict(_clean_state_dict(b5_ckpt["model_state_dict"]), strict=True)
        for param in ood_model.parameters():
            param.requires_grad = False
        ood_model.to(DEVICE)
        ood_model.eval()

        # Verify B5 prototype metadata & class order
        b5_pdata = torch.load(b5_proto_path, map_location="cpu", weights_only=False)
        if not isinstance(b5_pdata, dict) or "federated_prototypes" not in b5_pdata:
            raise ValueError("Invalid B5 prototype checkpoint structure.")
        if list(b5_pdata.get("classes", [])) != EXPECTED_CLASSES:
            raise ValueError(f"B5 prototype class ordering mismatch: {b5_pdata.get('classes')}")

        # 2. Load Exp 3 Round 2 classification candidate & verified prototypes
        exp3_ckpt = torch.load(exp3_ckpt_path, map_location=DEVICE, weights_only=False)
        if not isinstance(exp3_ckpt, dict) or "model_state_dict" not in exp3_ckpt:
            raise ValueError("Invalid Exp 3 checkpoint structure (missing model_state_dict).")
        if (
            exp3_ckpt.get("head_variant") != "b5_cosine"
            or int(exp3_ckpt.get("embed_dim", 0)) != 320
            or int(exp3_ckpt.get("num_classes", 0)) != 7
        ):
            raise ValueError("Exp 3 checkpoint architecture metadata mismatch.")

        proto_raw = exp3_ckpt.get("federated_prototypes")
        if proto_raw is None:
            proto_raw = exp3_ckpt.get("learned_prototype_weights")
        if not isinstance(proto_raw, torch.Tensor):
            raise ValueError("Invalid Exp 3 prototypes: expected torch.Tensor.")
        proto_tensor = proto_raw.detach().to(DEVICE).float()
        if tuple(proto_tensor.shape) != (7, 320):
            raise ValueError(f"Exp 3 prototype shape mismatch: {tuple(proto_tensor.shape)} != (7, 320)")
        if not torch.isfinite(proto_tensor).all() or not bool(torch.any(proto_tensor != 0).item()):
            raise ValueError("Corrupted Exp 3 prototypes (non-finite or all-zero tensor).")
        clf_prototypes = F.normalize(proto_tensor, p=2, dim=1)

        clf_model = get_lightweight_vit(
            num_classes=7,
            pretrained=False,
            head_variant="b5_cosine",
        )
        clf_model.cosine_scale = float(exp3_ckpt.get("cosine_scale", 16.0))
        clf_model.load_state_dict(_clean_state_dict(exp3_ckpt["model_state_dict"]), strict=True)
        for param in clf_model.parameters():
            param.requires_grad = False
        clf_model.to(DEVICE)
        clf_model.eval()

        # Explicit device alignment check
        ood_dev = next(ood_model.parameters()).device
        clf_dev = next(clf_model.parameters()).device
        if ood_dev != DEVICE or clf_dev != DEVICE or clf_prototypes.device != DEVICE:
            raise RuntimeError(
                f"Device placement mismatch: expected={DEVICE}, ood={ood_dev}, clf={clf_dev}, protos={clf_prototypes.device}"
            )

        init_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        bundle = {
            "cache_key": cache_key,
            "engine_mode": "a1_dual_research",
            "ood_model": ood_model,
            "clf_model": clf_model,
            "clf_prototypes": clf_prototypes,
            "device": DEVICE,
            "init_duration_ms": init_ms,
            "ood_msg": f"Successfully loaded B5 Round 11 OOD backbone: '{b5_model_path}'",
            "clf_msg": f"Successfully loaded Exp 3 Round 2 classifier: '{exp3_ckpt_path}'",
            "proto_msg": f"Successfully loaded Exp 3 Round 2 prototypes from '{exp3_ckpt_path}'",
            "metadata": {
                "engine_mode": "a1_dual_research",
                "is_dual_model": True,
                "ood_backbone_id": "b5_round11_f384",
                "ood_model_sha256": b5_sha,
                "ood_proto_sha256": b5_proto_sha,
                "active_classifier_id": f"{exp3_ckpt.get('experiment', 'exp3_lpft_s34_domain_cbs')}_r{exp3_ckpt.get('best_round', 2)}",
                "clf_model_sha256": exp3_sha,
                "clf_experiment": str(exp3_ckpt.get("experiment", "exp3_lpft_s34_domain_cbs")),
                "clf_round": int(exp3_ckpt.get("best_round", 2)),
                "clf_seed": int(exp3_ckpt.get("seed", 42)),
                "classes": EXPECTED_CLASSES,
                "client_counts": b5_pdata.get("client_counts", {}),
                "device": str(DEVICE),
            },
        }
        _A1_CACHE = bundle
        logger.info(
            "Initialized A1 dual research engine in %.2f ms (device=%s, b5=%s..., exp3=%s...)",
            init_ms,
            DEVICE,
            b5_sha[:12],
            exp3_sha[:12],
        )
        return bundle

