"""Azure OpenAI / Microsoft Foundry REST adapter with Structured Outputs and deterministic offline mock.

Follows the `*_provider.py` backend provider boundary rule (AGENTS.md Section 9):
- Calls Azure OpenAI REST API via `httpx` (zero heavy SDKs).
- Supports OpenAI Structured Outputs (`response_format={"type": "json_schema", ...}`)
  constrained strictly to `LLMGenerationOutput`.
- Supports embeddings via `text-embedding-3-small` with L2 normalization.
- Provides a 100% deterministic offline mock mode (`mock_mode=True`) and supports
  injected `httpx.Client` (e.g., `httpx.MockTransport`) for unit testing without live calls.
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Callable
from types import SimpleNamespace
from typing import Any

import httpx
import numpy as np

from src.config import (
    get_azure_openai_api_key,
    get_azure_openai_api_version,
    get_azure_openai_chat_deployment,
    get_azure_openai_data_zone,
    get_azure_openai_embed_deployment,
    get_azure_openai_embed_dim,
    get_azure_openai_endpoint,
)
from src.models import LLMCitationItem, LLMGenerationOutput


def _l2_normalize(vectors: np.ndarray) -> np.ndarray:
    arr = np.asarray(vectors, dtype=np.float32)
    if arr.size == 0:
        return arr
    if arr.ndim == 1:
        norm = float(np.linalg.norm(arr))
        return (arr / max(norm, 1e-12)).astype(np.float32)
    norms = np.linalg.norm(arr, axis=1, keepdims=True)
    return (arr / np.maximum(norms, 1e-12)).astype(np.float32)


def build_llm_output_json_schema() -> dict[str, Any]:
    """Build strict Azure OpenAI Structured Outputs JSON schema matching LLMGenerationOutput."""
    return {
        "type": "object",
        "additionalProperties": False,
        "required": [
            "intent",
            "answer_friendly",
            "citations",
            "follow_up_suggestions",
        ],
        "properties": {
            "intent": {
                "type": "string",
                "enum": [
                    "GENERAL_POLICY",
                    "PERSONAL_RECORD_OR_GRIEVANCE",
                    "OUT_OF_SCOPE_OR_UNANSWERABLE",
                    "PROMPT_INJECTION",
                ],
            },
            "answer_friendly": {"type": "string"},
            "citations": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["chunk_id", "verbatim_quote"],
                    "properties": {
                        "chunk_id": {"type": "string"},
                        "verbatim_quote": {"type": "string"},
                    },
                },
            },
            "follow_up_suggestions": {
                "type": "array",
                "items": {"type": "string"},
            },
        },
    }


def deterministic_mock_embedding(text: str, dim: int) -> np.ndarray:
    """Derive a reproducible unit-norm float32 vector from SHA-256 of text (offline mock)."""
    digest = hashlib.sha256(text.encode("utf-8")).digest()
    seed = int.from_bytes(digest[:8], "big") & 0xFFFFFFFF
    rng = np.random.default_rng(seed)
    vec = rng.standard_normal(dim).astype(np.float32)
    return _l2_normalize(vec)


class _AzureModelsCompatShim:
    """Lightweight `.models` shim allowing existing retriever/rewriter code to use AzureOpenAIProvider."""

    def __init__(self, provider: AzureOpenAIProvider) -> None:
        self._provider = provider

    def embed_content(
        self,
        *,
        model: str | None = None,
        contents: list[str] | str,
        config: Any | None = None,
    ) -> SimpleNamespace:
        out_dim = getattr(config, "output_dimensionality", None) or self._provider.embed_dim
        if isinstance(contents, str):
            vec = self._provider.embed_query(contents, output_dim=int(out_dim))
            return SimpleNamespace(embeddings=[SimpleNamespace(values=vec.tolist())])
        mat = self._provider.embed_documents(list(contents), output_dim=int(out_dim))
        return SimpleNamespace(
            embeddings=[SimpleNamespace(values=row.tolist()) for row in mat]
        )

    def generate_content(
        self,
        *,
        model: str | None = None,
        contents: str,
        config: Any | None = None,
    ) -> SimpleNamespace:
        system_instruction = str(getattr(config, "system_instruction", "") or "")
        temperature = float(getattr(config, "temperature", 0.0) or 0.0)
        max_tokens = int(getattr(config, "max_output_tokens", 256) or 256)
        response_schema = getattr(config, "response_schema", None)
        if response_schema is LLMGenerationOutput:
            parsed, _ = self._provider.generate_structured(
                system_prompt=system_instruction,
                user_prompt=str(contents),
                temperature=temperature,
                max_tokens=max_tokens,
            )
            return SimpleNamespace(parsed=parsed, text=parsed.model_dump_json())
        text = self._provider.generate_text(
            system_prompt=system_instruction,
            user_prompt=str(contents),
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return SimpleNamespace(text=text)


class AzureOpenAIProvider:
    """Azure OpenAI / Microsoft Foundry REST provider for structured RAG generation and embeddings."""

    provider_name: str = "azure_openai"

    def __init__(
        self,
        *,
        endpoint: str | None = None,
        api_key: str | None = None,
        api_version: str | None = None,
        chat_deployment: str | None = None,
        embed_deployment: str | None = None,
        embed_dim: int | None = None,
        data_zone: str | None = None,
        timeout_seconds: float = 20.0,
        http_client: httpx.Client | None = None,
        mock_mode: bool = False,
        mock_structured_fn: Callable[[str, str], LLMGenerationOutput] | None = None,
        mock_text_fn: Callable[[str, str], str] | None = None,
    ) -> None:
        self.endpoint = (
            endpoint.strip().rstrip("/")
            if endpoint is not None
            else (get_azure_openai_endpoint() or "")
        )
        self._api_key = (
            api_key.strip()
            if api_key is not None
            else (get_azure_openai_api_key() or "")
        )
        self.api_version = (api_version or get_azure_openai_api_version()).strip()
        self.chat_deployment = (chat_deployment or get_azure_openai_chat_deployment()).strip()
        self.embed_deployment = (embed_deployment or get_azure_openai_embed_deployment()).strip()
        self.embed_dim = int(embed_dim) if embed_dim is not None else get_azure_openai_embed_dim()
        self.data_zone = (data_zone or get_azure_openai_data_zone()).strip()
        self.timeout_seconds = timeout_seconds
        self._http_client = http_client
        self.mock_mode = mock_mode
        self._mock_structured_fn = mock_structured_fn
        self._mock_text_fn = mock_text_fn
        self.models = _AzureModelsCompatShim(self)

    @property
    def chat_model(self) -> str:
        return self.chat_deployment

    @property
    def embed_model(self) -> str:
        return self.embed_deployment

    def is_configured(self) -> bool:
        """Return True when endpoint and API key are configured (or mock_mode is enabled)."""
        return bool(self.mock_mode or (self.endpoint and self._api_key))

    def _require_credentials(self) -> None:
        if not self.endpoint or not self._api_key:
            raise RuntimeError(
                "AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_API_KEY must be configured "
                "for AzureOpenAIProvider (or pass mock_mode=True for offline tests)."
            )

    def build_chat_url(self) -> str:
        return (
            f"{self.endpoint}/openai/deployments/{self.chat_deployment}/chat/completions"
            f"?api-version={self.api_version}"
        )

    def build_embeddings_url(self) -> str:
        return (
            f"{self.endpoint}/openai/deployments/{self.embed_deployment}/embeddings"
            f"?api-version={self.api_version}"
        )

    def build_headers(self) -> dict[str, str]:
        return {
            "api-key": self._api_key,
            "Content-Type": "application/json",
        }

    def build_structured_chat_payload(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.0,
        max_tokens: int = 900,
    ) -> dict[str, Any]:
        """Build Azure OpenAI Chat Completions payload enforcing strict JSON schema."""
        return {
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
            "max_completion_tokens": max_tokens,
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": "llm_generation_output",
                    "strict": True,
                    "schema": build_llm_output_json_schema(),
                },
            },
        }

    def build_text_chat_payload(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.0,
        max_tokens: int = 256,
    ) -> dict[str, Any]:
        return {
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
            "max_completion_tokens": max_tokens,
        }

    def build_embeddings_payload(
        self,
        texts: list[str],
        output_dim: int | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {"input": texts}
        dim = output_dim if output_dim is not None else self.embed_dim
        if dim > 0 and self.embed_deployment.lower().startswith("text-embedding-3"):
            payload["dimensions"] = int(dim)
        return payload

    def _post_json(self, url: str, payload: dict[str, Any]) -> dict[str, Any]:
        self._require_credentials()
        headers = self.build_headers()
        if self._http_client is not None:
            resp = self._http_client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            return dict(resp.json())
        with httpx.Client(timeout=self.timeout_seconds) as client:
            resp = client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            return dict(resp.json())

    def embed_documents(
        self,
        texts: list[str],
        doc_title: str = "",
        output_dim: int | None = None,
    ) -> np.ndarray:
        """Embed a batch of document chunks into L2-normalized float32 vectors."""
        dim = int(output_dim) if output_dim is not None else self.embed_dim
        if not texts:
            return np.zeros((0, dim), dtype=np.float32)

        if self.mock_mode:
            rows = [deterministic_mock_embedding(t, dim) for t in texts]
            return _l2_normalize(np.vstack(rows))

        payload = self.build_embeddings_payload(texts, output_dim=dim)
        data = self._post_json(self.build_embeddings_url(), payload)
        items = sorted(data.get("data", []), key=lambda item: int(item.get("index", 0)))
        if len(items) != len(texts):
            raise RuntimeError(
                f"Azure OpenAI embedding count mismatch: expected {len(texts)}, got {len(items)}."
            )
        matrix = np.asarray([item["embedding"] for item in items], dtype=np.float32)
        return _l2_normalize(matrix)

    def embed_query(self, query: str, output_dim: int | None = None) -> np.ndarray:
        """Embed a single query string into an L2-normalized float32 vector."""
        dim = int(output_dim) if output_dim is not None else self.embed_dim
        if self.mock_mode:
            return deterministic_mock_embedding(query, dim)
        mat = self.embed_documents([query], output_dim=dim)
        return _l2_normalize(mat[0])

    def _default_mock_structured(self, system_prompt: str, user_prompt: str) -> LLMGenerationOutput:
        if self._mock_structured_fn is not None:
            return self._mock_structured_fn(system_prompt, user_prompt)
        return LLMGenerationOutput(
            intent="OUT_OF_SCOPE_OR_UNANSWERABLE",
            answer_friendly=(
                "Chế độ mô phỏng ngoại tuyến Azure OpenAI (gpt-6-luna) chưa nhận câu trả lời mẫu "
                "khớp ngữ cảnh."
            ),
            citations=[],
            follow_up_suggestions=[],
        )

    def generate_structured(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        temperature: float = 0.0,
        max_tokens: int = 900,
    ) -> tuple[LLMGenerationOutput, str]:
        """Call Azure OpenAI Chat Completions with Structured Outputs and parse LLMGenerationOutput."""
        if self.mock_mode:
            return self._default_mock_structured(system_prompt, user_prompt), self.chat_deployment

        payload = self.build_structured_chat_payload(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        data = self._post_json(self.build_chat_url(), payload)
        choices = data.get("choices") or []
        if not choices:
            raise RuntimeError("Azure OpenAI chat response contained no choices.")
        message = choices[0].get("message") or {}
        if message.get("refusal"):
            return (
                LLMGenerationOutput(
                    intent="OUT_OF_SCOPE_OR_UNANSWERABLE",
                    answer_friendly=str(message["refusal"]),
                    citations=[],
                    follow_up_suggestions=[],
                ),
                self.chat_deployment,
            )
        content = message.get("content", "")
        if isinstance(content, dict):
            parsed = LLMGenerationOutput.model_validate(content)
        else:
            raw_text = str(content).strip()
            if not raw_text:
                raise RuntimeError("Azure OpenAI structured response content was empty.")
            # Handle optional markdown JSON fence if a proxy strips strict mode
            if raw_text.startswith("```"):
                raw_text = raw_text.strip("`").removeprefix("json").strip()
            parsed = LLMGenerationOutput.model_validate_json(raw_text)
        return parsed, self.chat_deployment

    def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        temperature: float = 0.0,
        max_tokens: int = 256,
    ) -> str:
        """Call Azure OpenAI Chat Completions for plain-text utility tasks (e.g. query rewriting)."""
        if self.mock_mode:
            if self._mock_text_fn is not None:
                return self._mock_text_fn(system_prompt, user_prompt)
            return user_prompt.splitlines()[-1].strip() if user_prompt else ""

        payload = self.build_text_chat_payload(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        data = self._post_json(self.build_chat_url(), payload)
        choices = data.get("choices") or []
        if not choices:
            return ""
        content = (choices[0].get("message") or {}).get("content", "")
        if isinstance(content, (dict, list)):
            return json.dumps(content, ensure_ascii=False)
        return str(content).strip()

    def __repr__(self) -> str:
        return (
            f"AzureOpenAIProvider(deployment={self.chat_deployment!r}, "
            f"embed_deployment={self.embed_deployment!r}, "
            f"data_zone={self.data_zone!r}, configured={self.is_configured()})"
        )


__all__ = [
    "AzureOpenAIProvider",
    "LLMCitationItem",
    "build_llm_output_json_schema",
    "deterministic_mock_embedding",
]
