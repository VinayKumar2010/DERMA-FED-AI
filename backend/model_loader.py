"""
Dedicated FastAPI Backend Model & Artifact Loader (Zero Streamlit Coupling).

Provides a clean thread-safe backend interface while delegating checkpoint loading
to `app.model_loader` so existing Streamlit entrypoints and regression mocks remain intact.
"""

from app.model_loader import (
    DEFAULT_ENGINE_MODE,
    EXPECTED_CLASSES,
    EXPECTED_PRODUCTION_ARTIFACT_SHA256,
    SUPPORTED_ENGINE_MODES,
    _is_phase47_rollback,
    clear_a1_dual_engine_cache,
    get_device,
    get_selected_engine_mode,
    has_required_model_artifacts,
    load_a1_dual_engine,
    load_federated_prototypes,
    load_final_model,
)

__all__ = [
    "DEFAULT_ENGINE_MODE",
    "EXPECTED_CLASSES",
    "EXPECTED_PRODUCTION_ARTIFACT_SHA256",
    "SUPPORTED_ENGINE_MODES",
    "_is_phase47_rollback",
    "clear_a1_dual_engine_cache",
    "get_device",
    "get_selected_engine_mode",
    "has_required_model_artifacts",
    "load_a1_dual_engine",
    "load_federated_prototypes",
    "load_final_model",
]
