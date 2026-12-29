"""Configuration constants and runtime settings for Crema HR & HSE Policy RAG."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def should_skip_dotenv() -> bool:
    """Return True when CREMA_SKIP_DOTENV disables loading apps/crema-rag/.env."""
    return os.getenv("CREMA_SKIP_DOTENV", "").strip().lower() in {"1", "true", "yes", "on"}


def is_live_llm_allowed() -> bool:
    """Return False when CREMA_ALLOW_LIVE_LLM explicitly disables live external LLM/embedding calls."""
    return os.getenv("CREMA_ALLOW_LIVE_LLM", "1").strip().lower() not in {"0", "false", "no", "off"}


if not should_skip_dotenv():
    load_dotenv(PROJECT_ROOT / ".env", override=False)

DATA_RAW_DIR = PROJECT_ROOT / "data" / "raw"
DATA_CACHE_DIR = PROJECT_ROOT / "data" / "cache"
INGESTED_DIR = PROJECT_ROOT / "data" / "ingested"
EVAL_DIR = PROJECT_ROOT / "eval"

CHUNKER_VERSION = "1.0.1"

DOC_NATURE_LABELS: dict[str, str] = {
    "consolidated_law": "[Văn bản pháp luật hợp nhất]",
    "legal_decree": "[Nghị định pháp luật]",
    "enterprise_reference": "[Tiêu chuẩn doanh nghiệp tham chiếu]",
    "synthetic_policy": "[Văn bản mẫu mô phỏng]",
}

# Provider selection (Option A: Gemini or Azure OpenAI / Microsoft Foundry)
LLM_PROVIDER = os.getenv("CREMA_LLM_PROVIDER", "gemini").strip().lower() or "gemini"

# Gemini model settings (configured here for Stage 2+)
EMBEDDING_MODEL = os.getenv("CREMA_EMBEDDING_MODEL", "gemini-embedding-001")
EMBEDDING_OUTPUT_DIM = int(os.getenv("CREMA_EMBEDDING_DIM", "768"))
GENERATION_MODEL = os.getenv("CREMA_GENERATION_MODEL", "gemini-3.5-flash-lite")
REWRITER_MODEL = os.getenv("CREMA_REWRITER_MODEL", "gemini-3.5-flash-lite")
FALLBACK_FLASH_MODELS: tuple[str, ...] = (
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
    "gemini-3.7-flash",
)

# Azure OpenAI / Microsoft Foundry settings (Stage 7)
AZURE_OPENAI_API_VERSION = os.getenv("AZURE_OPENAI_API_VERSION", "2024-10-21")
AZURE_OPENAI_CHAT_DEPLOYMENT = os.getenv("AZURE_OPENAI_CHAT_DEPLOYMENT", "gpt-6-luna")
AZURE_OPENAI_EMBED_DEPLOYMENT = os.getenv("AZURE_OPENAI_EMBED_DEPLOYMENT", "text-embedding-3-small")
AZURE_OPENAI_EMBED_DIM = int(os.getenv("AZURE_OPENAI_EMBED_DIM", "1536"))
AZURE_OPENAI_DATA_ZONE = os.getenv("AZURE_OPENAI_DATA_ZONE", "EU Data Zone")

# Calibrated retrieval gates (calibrated on 36-item Calibration Set in Stage 4; tuned for everyday synonyms)
TAU_COSINE_REJECT = float(os.getenv("CREMA_TAU_COSINE_REJECT", "0.65"))
TAU_COSINE_FLOOR = float(os.getenv("CREMA_TAU_COSINE_FLOOR", "0.62"))

# Auth & storage settings (Stage 5)
DB_BACKEND = os.getenv("DB_BACKEND", "sqlite")
SQLITE_DB_PATH = PROJECT_ROOT / "data" / "crema_backlog.db"
K_ANONYMITY_MIN_HITS = 3
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "").strip()


def _get_env_with_reload(var_name: str) -> str | None:
    val = os.getenv(var_name, "").strip()
    if not val and not should_skip_dotenv():
        load_dotenv(PROJECT_ROOT / ".env", override=False)
        val = os.getenv(var_name, "").strip()
    return val or None


def get_gemini_api_key() -> str | None:
    """Return primary GEMINI_API_KEY (API 1) from environment, reloading .env once if empty."""
    return _get_env_with_reload("GEMINI_API_KEY")


def get_gemini_api_key_2() -> str | None:
    """Return secondary GEMINI_API_KEY_2 (API 2) from environment, reloading .env once if empty."""
    return _get_env_with_reload("GEMINI_API_KEY_2")


def get_gemini_api_key_3() -> str | None:
    """Return tertiary GEMINI_API_KEY_3 (API 3) from environment, reloading .env once if empty."""
    return _get_env_with_reload("GEMINI_API_KEY_3")


def get_gemini_api_keys() -> list[str]:
    """Return deduplicated list of configured Gemini API keys in priority order."""
    keys: list[str] = []
    for key in (get_gemini_api_key(), get_gemini_api_key_2(), get_gemini_api_key_3()):
        if key and key not in keys:
            keys.append(key)
    return keys


def get_hr_api_key() -> str | None:
    """Return HR_API_KEY from environment, reloading .env once if empty."""
    return _get_env_with_reload("HR_API_KEY")


def get_admin_api_key() -> str | None:
    """Return ADMIN_API_KEY from environment, reloading .env once if empty."""
    return _get_env_with_reload("ADMIN_API_KEY")


def get_llm_provider() -> str:
    """Return normalized active LLM provider ('gemini' or 'azure_openai')."""
    raw = os.getenv("CREMA_LLM_PROVIDER", LLM_PROVIDER).strip().lower()
    if raw in {"azure", "azure_openai", "azure-openai", "foundry"}:
        return "azure_openai"
    return "gemini"


def get_generation_model() -> str:
    """Return active Gemini generation model name."""
    return os.getenv("CREMA_GENERATION_MODEL", GENERATION_MODEL).strip() or "gemini-3.5-flash-lite"


def get_azure_openai_endpoint() -> str | None:
    """Return configured AZURE_OPENAI_ENDPOINT without trailing slash, or None."""
    val = os.getenv("AZURE_OPENAI_ENDPOINT", "").strip().rstrip("/")
    return val or None


def get_azure_openai_api_key() -> str | None:
    """Return configured AZURE_OPENAI_API_KEY, or None (never log or expose in API responses)."""
    val = os.getenv("AZURE_OPENAI_API_KEY", "").strip()
    return val or None


def get_azure_openai_api_version() -> str:
    """Return configured AZURE_OPENAI_API_VERSION (default 2024-10-21)."""
    return os.getenv("AZURE_OPENAI_API_VERSION", AZURE_OPENAI_API_VERSION).strip() or "2024-10-21"


def get_azure_openai_chat_deployment() -> str:
    """Return configured Azure OpenAI chat deployment name (default gpt-6-luna)."""
    return (
        os.getenv("AZURE_OPENAI_CHAT_DEPLOYMENT", AZURE_OPENAI_CHAT_DEPLOYMENT).strip()
        or "gpt-6-luna"
    )


def get_azure_openai_embed_deployment() -> str:
    """Return configured Azure OpenAI embedding deployment name (default text-embedding-3-small)."""
    return (
        os.getenv("AZURE_OPENAI_EMBED_DEPLOYMENT", AZURE_OPENAI_EMBED_DEPLOYMENT).strip()
        or "text-embedding-3-small"
    )


def get_azure_openai_embed_dim() -> int:
    """Return configured Azure OpenAI embedding dimensionality (default 1536)."""
    raw = os.getenv("AZURE_OPENAI_EMBED_DIM", str(AZURE_OPENAI_EMBED_DIM)).strip()
    try:
        dim = int(raw)
        return dim if dim > 0 else AZURE_OPENAI_EMBED_DIM
    except ValueError:
        return AZURE_OPENAI_EMBED_DIM


def get_azure_openai_data_zone() -> str:
    """Return configured Azure OpenAI residency zone label (default EU Data Zone)."""
    return os.getenv("AZURE_OPENAI_DATA_ZONE", AZURE_OPENAI_DATA_ZONE).strip() or "EU Data Zone"
