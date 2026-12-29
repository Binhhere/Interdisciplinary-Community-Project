"""Multi-provider LLM & embedding adapter registry (Option A: Gemini + Azure OpenAI / Foundry)."""

from __future__ import annotations

import time
from abc import ABC, abstractmethod
from typing import Any

import httpx
import numpy as np
from google.genai import errors as genai_errors
from google.genai import types

from src.azure_openai_provider import AzureOpenAIProvider
from src.config import (
    EMBEDDING_MODEL,
    EMBEDDING_OUTPUT_DIM,
    FALLBACK_FLASH_MODELS,
    get_azure_openai_api_key,
    get_azure_openai_api_version,
    get_azure_openai_chat_deployment,
    get_azure_openai_data_zone,
    get_azure_openai_embed_deployment,
    get_azure_openai_embed_dim,
    get_azure_openai_endpoint,
    get_gemini_api_keys,
    get_generation_model,
    get_llm_provider,
)
from src.indexer import (
    call_gemini_with_backoff,
    call_with_key_failover,
    get_genai_client,
    is_quota_error,
    l2_normalize,
)
from src.models import LLMGenerationOutput

GEMINI_FREE_TIER_WARNING = (
    "Gói Gemini miễn phí chỉ dùng cho dữ liệu tổng hợp/công khai phục vụ demo học thuật; "
    "dữ liệu thật doanh nghiệp bắt buộc dùng gói trả phí có DPA (Azure OpenAI trong tenant iLD "
    "hoặc Google Vertex AI trả phí)."
)

AZURE_RETIREMENT_NOTE = (
    "Sử dụng deployment chuẩn Microsoft Foundry (mặc định gpt-6-luna, EU Data Zone) và "
    "text-embedding-3-small; không dùng các thế hệ model cũ đã ngừng hỗ trợ."
)


class BaseLLMProvider(ABC):
    """Abstract provider interface shared by GeminiProvider and AzureOpenAIProvider."""

    provider_name: str
    chat_model: str
    embed_model: str
    embed_dim: int

    @abstractmethod
    def is_configured(self) -> bool:
        """Return True when required credentials or offline mock mode are active."""

    @abstractmethod
    def embed_documents(
        self,
        texts: list[str],
        doc_title: str = "",
        output_dim: int | None = None,
    ) -> np.ndarray:
        """Embed document chunk texts into L2-normalized float32 vectors."""

    @abstractmethod
    def embed_query(self, query: str, output_dim: int | None = None) -> np.ndarray:
        """Embed a single retrieval query into an L2-normalized float32 vector."""

    @abstractmethod
    def generate_structured(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        temperature: float = 0.0,
        max_tokens: int = 900,
    ) -> tuple[LLMGenerationOutput, str]:
        """Generate strict JSON matching LLMGenerationOutput and return (output, model_used)."""

    @abstractmethod
    def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        temperature: float = 0.0,
        max_tokens: int = 256,
    ) -> str:
        """Generate plain text (e.g., query normalization/rewriting)."""


BaseLLMProvider.register(AzureOpenAIProvider)


class GeminiProvider(BaseLLMProvider):
    """Google Gemini provider wrapping existing key failover and exponential backoff."""

    provider_name: str = "gemini"

    def __init__(
        self,
        *,
        client: Any | None = None,
        model: str | None = None,
        embed_model: str = EMBEDDING_MODEL,
        embed_dim: int = EMBEDDING_OUTPUT_DIM,
    ) -> None:
        self._client = client
        self.chat_model = (model or get_generation_model()).strip() or "gemini-3.5-flash-lite"
        self.embed_model = embed_model
        self.embed_dim = embed_dim

    def _resolve_client(self) -> Any:
        return self._client if self._client is not None else get_genai_client()

    def is_configured(self) -> bool:
        return bool(self._client is not None or get_gemini_api_keys())

    def embed_documents(
        self,
        texts: list[str],
        doc_title: str = "",
        output_dim: int | None = None,
    ) -> np.ndarray:
        dim = int(output_dim) if output_dim is not None else self.embed_dim
        if not texts:
            return np.zeros((0, dim), dtype=np.float32)
        resolved = self._resolve_client()
        cfg = types.EmbedContentConfig(
            task_type="RETRIEVAL_DOCUMENT",
            title=doc_title[:200] if doc_title else None,
            output_dimensionality=dim,
        )
        resp = call_gemini_with_backoff(
            lambda: call_with_key_failover(
                lambda c: c.models.embed_content(
                    model=self.embed_model,
                    contents=texts,
                    config=cfg,
                ),
                client=resolved,
            ),
            max_retries=2,
            initial_delay=1.5,
        )
        rows = [emb.values for emb in resp.embeddings]
        if len(rows) != len(texts):
            raise RuntimeError(
                f"Embedding response count mismatch: expected {len(texts)}, got {len(rows)}."
            )
        return l2_normalize(np.asarray(rows, dtype=np.float32))

    def embed_query(self, query: str, output_dim: int | None = None) -> np.ndarray:
        dim = int(output_dim) if output_dim is not None else self.embed_dim
        resolved = self._resolve_client()
        cfg = types.EmbedContentConfig(
            task_type="RETRIEVAL_QUERY",
            output_dimensionality=dim,
        )
        resp = call_gemini_with_backoff(
            lambda: call_with_key_failover(
                lambda c: c.models.embed_content(
                    model=self.embed_model,
                    contents=query,
                    config=cfg,
                ),
                client=resolved,
            ),
            max_retries=1,
            initial_delay=1.5,
        )
        return l2_normalize(np.asarray(resp.embeddings[0].values, dtype=np.float32))

    def generate_structured(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        temperature: float = 0.0,
        max_tokens: int = 900,
    ) -> tuple[LLMGenerationOutput, str]:
        resolved = self._resolve_client()
        candidate_models = [
            self.chat_model,
            *[m for m in FALLBACK_FLASH_MODELS if m != self.chat_model],
        ]
        resp: Any = None
        used_model = self.chat_model
        last_exc: Exception | None = None

        for pass_idx in range(2):
            if pass_idx == 1:
                if last_exc is not None and is_quota_error(last_exc):
                    break
                time.sleep(1.5)
            for candidate_model in candidate_models:
                cfg_kwargs: dict[str, Any] = {
                    "system_instruction": system_prompt,
                    "temperature": temperature,
                    "max_output_tokens": max_tokens,
                    "response_mime_type": "application/json",
                    "response_schema": LLMGenerationOutput,
                    "http_options": types.HttpOptions(
                        timeout=10000,
                        retry_options=types.HttpRetryOptions(attempts=1),
                    ),
                }
                if candidate_model != "gemini-3.5-flash-lite":
                    cfg_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)
                cfg = types.GenerateContentConfig(**cfg_kwargs)
                try:
                    resp = call_gemini_with_backoff(
                        lambda m=candidate_model, c=cfg: call_with_key_failover(
                            lambda cl: cl.models.generate_content(
                                model=m,
                                contents=user_prompt,
                                config=c,
                            ),
                            client=resolved,
                        ),
                        max_retries=0,
                        initial_delay=0.0,
                    )
                    used_model = candidate_model
                    break
                except (genai_errors.APIError, httpx.HTTPError, TimeoutError, ConnectionError) as exc:
                    last_exc = exc
                    if isinstance(exc, genai_errors.APIError):
                        code = getattr(exc, "code", None)
                        if code not in (404, 429, 500, 503, 504):
                            raise
            if resp is not None:
                break

        if resp is None:
            assert last_exc is not None
            raise last_exc

        parsed = getattr(resp, "parsed", None)
        if isinstance(parsed, LLMGenerationOutput):
            return parsed, used_model
        raw_text = (getattr(resp, "text", None) or "").strip()
        return LLMGenerationOutput.model_validate_json(raw_text), used_model

    def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        temperature: float = 0.0,
        max_tokens: int = 256,
    ) -> str:
        resolved = self._resolve_client()
        candidate_models = [
            self.chat_model,
            *[m for m in FALLBACK_FLASH_MODELS if m != self.chat_model],
        ]
        resp: Any = None
        last_exc: Exception | None = None
        for candidate_model in candidate_models:
            cfg_kwargs: dict[str, Any] = {
                "system_instruction": system_prompt,
                "temperature": temperature,
                "max_output_tokens": max_tokens,
                "http_options": types.HttpOptions(
                    timeout=10000,
                    retry_options=types.HttpRetryOptions(attempts=1),
                ),
            }
            if candidate_model != "gemini-3.5-flash-lite":
                cfg_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)
            cfg = types.GenerateContentConfig(**cfg_kwargs)
            try:
                resp = call_gemini_with_backoff(
                    lambda m=candidate_model, c=cfg: call_with_key_failover(
                        lambda cl: cl.models.generate_content(
                            model=m,
                            contents=user_prompt,
                            config=c,
                        ),
                        client=resolved,
                    ),
                    max_retries=0,
                    initial_delay=0.0,
                )
                break
            except (genai_errors.APIError, httpx.HTTPError, TimeoutError, ConnectionError) as exc:
                last_exc = exc
                if isinstance(exc, genai_errors.APIError):
                    code = getattr(exc, "code", None)
                    if code not in (404, 429, 500, 503, 504):
                        raise
        if resp is None:
            assert last_exc is not None
            raise last_exc
        return (getattr(resp, "text", None) or "").strip()


def get_active_provider(
    provider_name: str | None = None,
    *,
    client: Any | None = None,
    model: str | None = None,
    mock_mode: bool = False,
) -> BaseLLMProvider:
    """Instantiate the configured LLM provider ('gemini' or 'azure_openai')."""
    if isinstance(client, BaseLLMProvider):
        return client
    selected = (provider_name or get_llm_provider()).strip().lower()
    if selected in {"azure", "azure_openai", "azure-openai", "foundry"}:
        return AzureOpenAIProvider(
            chat_deployment=model or None,
            mock_mode=mock_mode,
        )
    return GeminiProvider(client=client, model=model)


def get_provider_status() -> dict[str, Any]:
    """Return safe, non-secret status summary for all Option A providers (NEVER exposes API keys)."""
    active = get_llm_provider()
    gemini_configured = bool(get_gemini_api_keys())
    azure_configured = bool(get_azure_openai_endpoint() and get_azure_openai_api_key())

    return {
        "active_provider": active,
        "providers": {
            "gemini": {
                "configured": gemini_configured,
                "model": get_generation_model(),
                "embed_model": EMBEDDING_MODEL,
                "embed_dim": EMBEDDING_OUTPUT_DIM,
                "free_tier_warning": GEMINI_FREE_TIER_WARNING,
            },
            "azure_openai": {
                "configured": azure_configured,
                "deployment": get_azure_openai_chat_deployment(),
                "embed_deployment": get_azure_openai_embed_deployment(),
                "embed_dim": get_azure_openai_embed_dim(),
                "api_version": get_azure_openai_api_version(),
                "data_zone": get_azure_openai_data_zone(),
                "retirement_note": AZURE_RETIREMENT_NOTE,
            },
        },
    }


__all__ = [
    "AZURE_RETIREMENT_NOTE",
    "BaseLLMProvider",
    "GEMINI_FREE_TIER_WARNING",
    "GeminiProvider",
    "AzureOpenAIProvider",
    "get_active_provider",
    "get_provider_status",
]
