"""Embedding generation, retry/backoff, and immutable SHA-256 disk caching."""

from __future__ import annotations

import hashlib
import json
import random
import re
import threading
import time
from collections import defaultdict
from collections.abc import Callable
from pathlib import Path
from typing import Any

import httpx
import numpy as np
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from src.chunker import chunk_document
from src.config import (
    CHUNKER_VERSION,
    DATA_CACHE_DIR,
    DATA_RAW_DIR,
    EMBEDDING_MODEL,
    EMBEDDING_OUTPUT_DIM,
    get_gemini_api_key,
    get_gemini_api_keys,
    is_live_llm_allowed,
)
from src.loader import load_document
from src.models import Chunk, IndexBuildStats

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}
_RETRY_IN_RE = re.compile(r"retry\s+(?:in|after)\s+([0-9]+(?:\.[0-9]+)?)\s*s", re.IGNORECASE)
_META_FILENAME = "embeddings_meta.json"
_VECTORS_FILENAME = "embeddings_vectors.npy"


def _normalize_cache_slug(value: str, fallback: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", value.strip().lower()).strip("_")
    return slug or fallback


def get_cache_filenames(
    provider: str = "gemini",
    embedding_model: str = EMBEDDING_MODEL,
    output_dim: int = EMBEDDING_OUTPUT_DIM,
) -> tuple[str, str]:
    """Return provider/model/dimension-namespaced cache filenames (meta JSON & vectors NPY)."""
    safe_provider = _normalize_cache_slug(provider, "gemini")
    safe_model = _normalize_cache_slug(embedding_model, "default")
    stem = f"embeddings_{safe_provider}_{safe_model}_{output_dim}"
    return f"{stem}_meta.json", f"{stem}_vectors.npy"


def compute_chunk_cache_key(
    raw_chunk_text: str,
    embedding_model: str = EMBEDDING_MODEL,
    output_dim: int = EMBEDDING_OUTPUT_DIM,
    chunker_version: str = CHUNKER_VERSION,
    provider: str = "gemini",
) -> str:
    """Compute immutable SHA-256 cache key tied to provider, text, model, dim, and chunker version."""
    safe_provider = _normalize_cache_slug(provider, "gemini")
    if safe_provider == "gemini":
        # Preserve exact legacy key digest so precomputed Gemini caches stay 100% compatible
        payload = f"{raw_chunk_text}|{embedding_model}|{output_dim}|{chunker_version}"
    else:
        payload = f"{safe_provider}|{raw_chunk_text}|{embedding_model}|{output_dim}|{chunker_version}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def l2_normalize(vectors: np.ndarray) -> np.ndarray:
    """L2-normalize 1D or 2D embedding array into float32."""
    arr = np.asarray(vectors, dtype=np.float32)
    if arr.size == 0:
        return arr
    if arr.ndim == 1:
        norm = float(np.linalg.norm(arr))
        return (arr / max(norm, 1e-12)).astype(np.float32)
    norms = np.linalg.norm(arr, axis=1, keepdims=True)
    return (arr / np.maximum(norms, 1e-12)).astype(np.float32)


_KEY_LOCK = threading.Lock()
_ACTIVE_KEY_INDEX = 0
_CLIENT_POOL: dict[str, genai.Client] = {}


def _require_live_llm_allowed() -> None:
    if not is_live_llm_allowed():
        raise RuntimeError(
            "Live Gemini API calls are disabled (CREMA_ALLOW_LIVE_LLM=0). "
            "Pass an explicit offline/mock client instead of calling get_genai_client()."
        )


def _get_pooled_client(api_key: str) -> genai.Client:
    _require_live_llm_allowed()
    with _KEY_LOCK:
        cached = _CLIENT_POOL.get(api_key)
        if cached is None:
            cached = genai.Client(api_key=api_key)
            _CLIENT_POOL[api_key] = cached
        return cached


def get_genai_client(api_key: str | None = None) -> genai.Client:
    """Create or return a pooled Google GenAI client using active GEMINI_API_KEY / GEMINI_API_KEY_2."""
    _require_live_llm_allowed()
    if api_key is not None and api_key.strip():
        return genai.Client(api_key=api_key.strip())
    keys = get_gemini_api_keys()
    if not keys:
        resolved = (get_gemini_api_key() or "").strip()
        if not resolved:
            raise RuntimeError("GEMINI_API_KEY is not configured in environment or .env.")
        keys = [resolved]
    with _KEY_LOCK:
        idx = _ACTIVE_KEY_INDEX % len(keys)
    return _get_pooled_client(keys[idx])


def is_quota_error(exc: Exception) -> bool:
    """Return True when exception indicates Gemini API 429 / RESOURCE_EXHAUSTED quota limit."""
    if isinstance(exc, genai_errors.APIError):
        code = getattr(exc, "code", None)
        msg_upper = str(exc).upper()
        return code == 429 or "RESOURCE_EXHAUSTED" in msg_upper or "429" in msg_upper
    msg_upper = str(exc).upper()
    return "429" in msg_upper and "RESOURCE_EXHAUSTED" in msg_upper


def call_with_key_failover[T](
    fn_for_client: Callable[[Any], T],
    client: Any | None = None,
) -> T:
    """Execute fn using active API key; on 429 cycle through backup keys, and stop if all fail."""
    global _ACTIVE_KEY_INDEX
    if client is not None and not isinstance(client, genai.Client):
        return fn_for_client(client)

    keys = get_gemini_api_keys()
    if not keys:
        raise RuntimeError("GEMINI_API_KEY is not configured in environment or .env.")

    with _KEY_LOCK:
        start_idx = _ACTIVE_KEY_INDEX % len(keys)

    last_exc: Exception | None = None
    for offset in range(len(keys)):
        idx = (start_idx + offset) % len(keys)
        cur_client = _get_pooled_client(keys[idx])
        if isinstance(cur_client, genai.Client):
            _require_live_llm_allowed()
        try:
            res = fn_for_client(cur_client)
            if offset > 0:
                with _KEY_LOCK:
                    _ACTIVE_KEY_INDEX = idx
            return res
        except Exception as exc:
            last_exc = exc
            if not is_quota_error(exc):
                raise
    assert last_exc is not None
    raise last_exc


def _extract_retry_delay_seconds(exc: Exception) -> float | None:
    match = _RETRY_IN_RE.search(str(exc))
    if match:
        return min(float(match.group(1)) + 2.0, 90.0)
    return None


def call_gemini_with_backoff[T](
    fn: Callable[[], T],
    max_retries: int = 6,
    initial_delay: float = 4.0,
) -> T:
    """Execute a Gemini SDK call with exponential backoff on transient errors (stops fast on 429 quota)."""
    last_exc: Exception | None = None
    for attempt in range(max_retries + 1):
        try:
            return fn()
        except (genai_errors.APIError, httpx.HTTPError, TimeoutError, ConnectionError) as exc:
            last_exc = exc
            if is_quota_error(exc):
                raise
            if isinstance(exc, genai_errors.APIError):
                code = getattr(exc, "code", None)
                is_transient = code is not None and code >= 500
                if not is_transient and code in (400, 401, 403, 404):
                    raise
            if attempt >= max_retries:
                break
            hinted = _extract_retry_delay_seconds(exc)
            delay = (
                hinted
                if hinted is not None
                else min(initial_delay * (2**attempt) + random.uniform(0.2, 1.0), 65.0)
            )
            time.sleep(delay)
    assert last_exc is not None
    raise last_exc


def load_corpus_chunks(raw_dir: Path = DATA_RAW_DIR) -> list[Chunk]:
    """Load and chunk all supported documents from raw_dir in deterministic filename order."""
    if not raw_dir.exists():
        return []
    files = sorted(
        p for p in raw_dir.iterdir()
        if p.is_file() and p.suffix.lower() in SUPPORTED_EXTENSIONS
    )
    all_chunks: list[Chunk] = []
    for path in files:
        loaded = load_document(path)
        all_chunks.extend(chunk_document(loaded))
    return all_chunks


def _load_disk_cache(
    cache_dir: Path,
    embedding_model: str,
    output_dim: int,
    provider: str = "gemini",
) -> tuple[list[str], np.ndarray]:
    """Load cached key list and L2-normalized float32 vectors if provider/model/dim compatible."""
    safe_provider = _normalize_cache_slug(provider, "gemini")
    meta_name, vec_name = get_cache_filenames(
        provider=safe_provider,
        embedding_model=embedding_model,
        output_dim=output_dim,
    )
    candidate_pairs: list[tuple[Path, Path]] = [(cache_dir / meta_name, cache_dir / vec_name)]
    # Backwards compatibility: allow Gemini default cache to read legacy un-namespaced files
    if safe_provider == "gemini":
        candidate_pairs.append((cache_dir / _META_FILENAME, cache_dir / _VECTORS_FILENAME))

    for meta_path, vec_path in candidate_pairs:
        if not meta_path.exists() or not vec_path.exists():
            continue
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            keys = meta.get("keys", [])
            meta_provider = meta.get("provider")
            if meta_provider is not None and _normalize_cache_slug(str(meta_provider), "gemini") != safe_provider:
                continue
            if meta.get("model") != embedding_model or meta.get("dim") != output_dim:
                continue
            matrix = np.load(vec_path, allow_pickle=False)
            if (
                not isinstance(keys, list)
                or matrix.ndim != 2
                or matrix.shape != (len(keys), output_dim)
            ):
                continue
            return [str(k) for k in keys], l2_normalize(matrix)
        except (OSError, ValueError, json.JSONDecodeError):
            continue

    return [], np.zeros((0, output_dim), dtype=np.float32)


def _save_disk_cache(
    cache_dir: Path,
    keys: list[str],
    vectors: np.ndarray,
    embedding_model: str,
    output_dim: int,
    provider: str = "gemini",
) -> None:
    """Persist cache keys and vectors atomically under provider/model/dim-namespaced files."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    safe_provider = _normalize_cache_slug(provider, "gemini")
    meta_name, vec_name = get_cache_filenames(
        provider=safe_provider,
        embedding_model=embedding_model,
        output_dim=output_dim,
    )
    meta_tmp = cache_dir / f".{meta_name}.tmp"
    vec_tmp = cache_dir / f".{vec_name}.tmp.npy"

    meta_payload = {
        "provider": safe_provider,
        "model": embedding_model,
        "dim": output_dim,
        "keys": keys,
    }
    meta_tmp.write_text(json.dumps(meta_payload, ensure_ascii=False), encoding="utf-8")
    np.save(vec_tmp, vectors.astype(np.float32))

    meta_tmp.replace(cache_dir / meta_name)
    vec_tmp.replace(cache_dir / vec_name)


class VectorIndex:
    """In-memory vector matrix paired with chunks and incremental disk cache support."""

    def __init__(
        self,
        chunks: list[Chunk],
        embeddings: np.ndarray,
        cache_dir: Path,
        embedding_model: str,
        output_dim: int,
        chunker_version: str,
        stats: IndexBuildStats,
        provider: str = "gemini",
    ) -> None:
        self.chunks = list(chunks)
        self.embeddings = l2_normalize(embeddings) if chunks else np.zeros((0, output_dim), dtype=np.float32)
        self.cache_dir = cache_dir
        self.embedding_model = embedding_model
        self.output_dim = output_dim
        self.chunker_version = chunker_version
        self.provider = _normalize_cache_slug(provider, "gemini")
        self.stats = stats

    def add_chunks(
        self,
        new_chunks: list[Chunk],
        client: Any | None = None,
        batch_size: int = 64,
    ) -> IndexBuildStats:
        """Append new chunks (reusing disk cache where available) without rebuilding existing rows."""
        existing_ids = {c.chunk_id for c in self.chunks}
        unique_new = [c for c in new_chunks if c.chunk_id not in existing_ids]
        if not unique_new:
            return IndexBuildStats(
                total_chunks=len(self.chunks),
                cache_hits=len(self.chunks),
                newly_embedded=0,
                api_batches_called=0,
            )

        combined_chunks = [*self.chunks, *unique_new]
        updated = build_or_load_index(
            chunks=combined_chunks,
            cache_dir=self.cache_dir,
            embedding_model=self.embedding_model,
            output_dim=self.output_dim,
            chunker_version=self.chunker_version,
            client=client,
            batch_size=batch_size,
            provider=self.provider,
        )
        self.chunks = updated.chunks
        self.embeddings = updated.embeddings
        self.stats = updated.stats
        return updated.stats


def _embed_document_batch(
    client: Any,
    texts: list[str],
    doc_title: str,
    embedding_model: str,
    output_dim: int,
) -> np.ndarray:
    """Embed a document-homogeneous batch using provider adapter or Gemini SDK."""
    if hasattr(client, "embed_documents") and callable(client.embed_documents):
        return l2_normalize(
            client.embed_documents(
                texts=texts,
                doc_title=doc_title,
                output_dim=output_dim,
            )
        )

    cfg = types.EmbedContentConfig(
        task_type="RETRIEVAL_DOCUMENT",
        title=doc_title[:200] if doc_title else None,
        output_dimensionality=output_dim,
    )
    resp = call_gemini_with_backoff(
        lambda: call_with_key_failover(
            lambda c: c.models.embed_content(
                model=embedding_model,
                contents=texts,
                config=cfg,
            ),
            client=client,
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


def build_or_load_index(
    chunks: list[Chunk] | None = None,
    raw_dir: Path = DATA_RAW_DIR,
    cache_dir: Path = DATA_CACHE_DIR,
    embedding_model: str = EMBEDDING_MODEL,
    output_dim: int = EMBEDDING_OUTPUT_DIM,
    chunker_version: str = CHUNKER_VERSION,
    client: Any | None = None,
    batch_size: int = 64,
    inter_batch_delay: float = 0.4,
    provider: str | None = None,
) -> VectorIndex:
    """Build or load cached document embeddings with SHA-256 deduplication and provider namespacing."""
    resolved_provider = _normalize_cache_slug(
        provider or str(getattr(client, "provider_name", "") or "gemini"),
        "gemini",
    )
    target_chunks = list(chunks) if chunks is not None else load_corpus_chunks(raw_dir)
    if not target_chunks:
        empty_stats = IndexBuildStats(
            total_chunks=0,
            cache_hits=0,
            newly_embedded=0,
            api_batches_called=0,
        )
        return VectorIndex(
            chunks=[],
            embeddings=np.zeros((0, output_dim), dtype=np.float32),
            cache_dir=cache_dir,
            embedding_model=embedding_model,
            output_dim=output_dim,
            chunker_version=chunker_version,
            stats=empty_stats,
            provider=resolved_provider,
        )

    cached_keys, cached_vectors = _load_disk_cache(
        cache_dir,
        embedding_model,
        output_dim,
        provider=resolved_provider,
    )
    key_to_row: dict[str, int] = {k: idx for idx, k in enumerate(cached_keys)}

    chunk_keys = [
        compute_chunk_cache_key(
            raw_chunk_text=c.text,
            embedding_model=embedding_model,
            output_dim=output_dim,
            chunker_version=chunker_version,
            provider=resolved_provider,
        )
        for c in target_chunks
    ]

    missing_items: list[tuple[str, Chunk]] = []
    seen_missing: set[str] = set()
    cache_hits = 0
    for key, chunk in zip(chunk_keys, target_chunks, strict=True):
        if key in key_to_row:
            cache_hits += 1
        elif key not in seen_missing:
            seen_missing.add(key)
            missing_items.append((key, chunk))

    newly_embedded = 0
    api_batches_called = 0

    if missing_items:
        if client is not None:
            resolved_client = client
        elif resolved_provider == "azure_openai":
            from src.azure_openai_provider import AzureOpenAIProvider

            resolved_client = AzureOpenAIProvider(
                embed_deployment=embedding_model,
                embed_dim=output_dim,
            )
        else:
            resolved_client = get_genai_client()
        clamped_batch = max(1, min(batch_size, 100))

        # Group by doc_title so EmbedContentConfig.title matches every chunk in the batch
        by_title: dict[str, list[tuple[str, Chunk]]] = defaultdict(list)
        for key, chunk in missing_items:
            by_title[chunk.doc_title].append((key, chunk))

        work_batches: list[tuple[str, list[tuple[str, Chunk]]]] = []
        for title, items in by_title.items():
            for start in range(0, len(items), clamped_batch):
                work_batches.append((title, items[start : start + clamped_batch]))

        for b_idx, (title, batch_items) in enumerate(work_batches):
            batch_vecs = _embed_document_batch(
                client=resolved_client,
                texts=[ch.text for _, ch in batch_items],
                doc_title=title,
                embedding_model=embedding_model,
                output_dim=output_dim,
            )
            api_batches_called += 1
            newly_embedded += len(batch_items)

            start_row = len(cached_keys)
            cached_vectors = (
                np.vstack([cached_vectors, batch_vecs])
                if cached_vectors.shape[0] > 0
                else batch_vecs
            )
            for offset, (key, _) in enumerate(batch_items):
                key_to_row[key] = start_row + offset
                cached_keys.append(key)

            _save_disk_cache(
                cache_dir,
                cached_keys,
                cached_vectors,
                embedding_model,
                output_dim,
                provider=resolved_provider,
            )
            if inter_batch_delay > 0 and b_idx < len(work_batches) - 1:
                time.sleep(inter_batch_delay)

    row_indices = [key_to_row[k] for k in chunk_keys]
    ordered_embeddings = cached_vectors[row_indices]

    stats = IndexBuildStats(
        total_chunks=len(target_chunks),
        cache_hits=cache_hits,
        newly_embedded=newly_embedded,
        api_batches_called=api_batches_called,
    )
    return VectorIndex(
        chunks=target_chunks,
        embeddings=ordered_embeddings,
        cache_dir=cache_dir,
        embedding_model=embedding_model,
        output_dim=output_dim,
        chunker_version=chunker_version,
        stats=stats,
        provider=resolved_provider,
    )
