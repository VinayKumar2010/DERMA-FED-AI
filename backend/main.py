"""
FastAPI UI Bridge for DERMA-FED AI — SPATIAL SKIN INTELLIGENCE
Phase 44 React Frontend Migration Backend Server
"""

import os
import sys
import logging

# Ensure workspace root is in sys.path
WORKSPACE_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if WORKSPACE_ROOT not in sys.path:
    sys.path.insert(0, WORKSPACE_ROOT)

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from backend.api.router import router as api_router

logger = logging.getLogger("derma_fed.server")
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("[%(asctime)s] [%(levelname)s] %(name)s: %(message)s"))
    logger.addHandler(handler)
    logger.setLevel(logging.INFO)

_IS_PRODUCTION = os.environ.get("DERMA_ENV", "development").strip().lower() == "production"

app = FastAPI(
    title="DERMA-FED AI — Spatial Skin Intelligence API",
    description="UI Bridge API connecting React Spatial Frontend to frozen PyTorch MobileViT Backbone & Federated Prototypes",
    version="1.0.0",
    docs_url=None if _IS_PRODUCTION else "/docs",
    redoc_url=None if _IS_PRODUCTION else "/redoc",
    openapi_url=None if _IS_PRODUCTION else "/openapi.json",
)

# Approved development & workstation ports (restricted for Phase 3 security hardening)
APPROVED_DEV_PORTS = ("5173", "3000", "8000", "8080")
ALLOWED_ORIGINS = [
    f"http://{host}:{port}"
    for host in ("localhost", "127.0.0.1", "192.168.137.1")
    for port in APPROVED_DEV_PORTS
]

# Optional comma-separated extra origins via environment variable (wildcard rejected with credentials)
_extra_origins = os.environ.get("CORS_EXTRA_ORIGINS", "").strip()
if _extra_origins:
    for _raw_origin in _extra_origins.split(","):
        _cleaned = _raw_origin.strip().rstrip("/")
        if _cleaned and _cleaned != "*":
            ALLOWED_ORIGINS.append(_cleaned)

# Regex strictly matching localhost, 127.0.0.1, or RFC 1918 private network IPs ONLY on approved ports
ALLOWED_ORIGIN_REGEX = (
    r"^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+):(5173|3000|8000|8080)$"
)

# Enable CORS with restricted origin & port rules
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=ALLOWED_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS", "HEAD"],
    allow_headers=["Content-Type", "Authorization", "X-DERMA-API-KEY", "Accept", "Origin", "X-Requested-With"],
    expose_headers=["Content-Disposition"],
    max_age=600,
)

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Applies defensive HTTP security headers without breaking camera or PDF blob downloads."""
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Permitted-Cross-Domain-Policies", "none")
    response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(), geolocation=()")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


@app.exception_handler(Exception)
async def sanitized_global_exception_handler(request: Request, exc: Exception):
    """Logs detailed exception trace server-side while returning sanitized HTTP 500."""
    logger.exception("Unhandled server exception at %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please contact the workstation administrator."}
    )

app.include_router(api_router, prefix="/api")

@app.get("/")
def read_root():
    payload = {
        "service": "DERMA-FED AI API Bridge",
        "status": "online",
    }
    if not _IS_PRODUCTION:
        payload["documentation"] = "/docs"
    return payload

if __name__ == "__main__":
    import uvicorn
    # Bind via hosting provider PORT -> DERMA_PORT -> 8000; reload disabled in production
    _env_mode = os.environ.get("DERMA_ENV", "development").strip().lower()
    _host = os.environ.get("DERMA_HOST", "0.0.0.0").strip() or "0.0.0.0"
    _port = int(os.environ.get("PORT") or os.environ.get("DERMA_PORT") or "8000")
    _reload = (_env_mode != "production") and (
        os.environ.get("DERMA_RELOAD", "false").strip().lower() in ("1", "true", "yes")
    )
    uvicorn.run("backend.main:app", host=_host, port=_port, reload=_reload, workers=1)
