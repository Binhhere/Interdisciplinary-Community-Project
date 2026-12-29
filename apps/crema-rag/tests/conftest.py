"""Shared pytest fixtures, offline network guards, and deterministic test client for Crema RAG.

Design goals:
- When `CREMA_ALLOW_LIVE_LLM=0` (or when running non-`live` tests without explicit
  `CREMA_ALLOW_LIVE_LLM=1`), all outbound network calls to Gemini/Azure/external hosts
  are strictly blocked and raise a clear `RuntimeError`.
- Legacy tests named `*_live_*` (e.g., Stage 3 live-API integration tests) automatically
  receive `@pytest.mark.live` so both `-m "not live"` and `-k "not live"` behave identically.
- `OfflineDeterministicClient` mirrors the `google.genai.Client` `.models` interface with
  deterministic L2-normalized embeddings and strictly grounded extractive JSON responses
  built exclusively from the retrieved `NGỮ CẢNH ĐƯỢC CẤP` chunks.
"""

from __future__ import annotations

import hashlib
import os
import re
import unicodedata
import urllib.request
from functools import lru_cache
from types import SimpleNamespace
from typing import Any

# In offline test mode, prevent developer local .env files from silently leaking credentials
# before any src.* module is imported.
if os.getenv("CREMA_ALLOW_LIVE_LLM", "").strip().lower() in {"0", "false", "no", "off"}:
    os.environ.setdefault("CREMA_SKIP_DOTENV", "1")

import httpx
import numpy as np
import pytest
from google import genai
from rank_bm25 import BM25Okapi

from src.config import (
    CHUNKER_VERSION,
    DATA_CACHE_DIR,
    DATA_RAW_DIR,
    EMBEDDING_MODEL,
    EMBEDDING_OUTPUT_DIM,
    is_live_llm_allowed,
)
from src.indexer import (
    _load_disk_cache,
    compute_chunk_cache_key,
    get_genai_client,
    l2_normalize,
    load_corpus_chunks,
)
from src.models import LLMCitationItem, LLMGenerationOutput
from src.retriever import tokenize_unaccented_bigrams
from src.verifier import count_quote_words

_TRUTHY_VALUES = {"1", "true", "yes", "on"}
_FALSY_VALUES = {"0", "false", "no", "off"}

_CHUNK_HEADER_RE = re.compile(r"^\[CHUNK\s+#\d+\s*\|\s*chunk_id=([^\s|\]]+)[^\n]*\]\s*\n", re.MULTILINE)
_REWRITER_HISTORY_USER_RE = re.compile(r"^-\s*Người dùng:\s*(.+)$", re.MULTILINE)
_REWRITER_CURRENT_RE = re.compile(r"Câu hỏi hiện tại:\s*(.+)$", re.DOTALL)
_REWRITER_UNACCENTED_RE = re.compile(r"Câu hỏi cần khôi phục dấu:\s*(.+)$", re.DOTALL)

# Small deterministic Vietnamese accent restoration map for offline rewriter tests
_UNACCENTED_PHRASE_MAP: tuple[tuple[str, str], ...] = (
    ("lam them gio", "làm thêm giờ"),
    ("ngay nghi le tet", "ngày nghỉ lễ tết"),
    ("ngay nghi le", "ngày nghỉ lễ"),
    ("ngay nghi hang tuan", "ngày nghỉ hằng tuần"),
    ("duoc huong it nhat", "được hưởng ít nhất"),
    ("bao nhieu phan tram", "bao nhiêu phần trăm"),
    ("cong ty co ho tro", "công ty có hỗ trợ"),
    ("goi vay mua nha", "gói vay mua nhà"),
    ("khong gian kin", "không gian kín"),
    ("nha thau", "nhà thầu"),
    ("tai nan lao dong", "tai nạn lao động"),
    ("ban dem", "ban đêm"),
    ("vao ngay", "vào ngày"),
    ("khong", "không"),
)


def _is_explicit_live_opt_in() -> bool:
    return os.getenv("CREMA_ALLOW_LIVE_LLM", "").strip().lower() in _TRUTHY_VALUES


def _is_explicit_offline_mode() -> bool:
    return os.getenv("CREMA_ALLOW_LIVE_LLM", "").strip().lower() in _FALSY_VALUES


def _hash_unit_vector(seed_text: str, dim: int) -> np.ndarray:
    digest = hashlib.sha256(seed_text.encode("utf-8")).digest()
    seed = int.from_bytes(digest[:8], "big") & 0xFFFFFFFF
    rng = np.random.default_rng(seed)
    vec = rng.standard_normal(dim).astype(np.float32)
    return l2_normalize(vec)


def _restore_vietnamese_accents_offline(text: str) -> str:
    restored = text.strip()
    for plain, accented in _UNACCENTED_PHRASE_MAP:
        restored = re.sub(
            rf"(?<!\w){re.escape(plain)}(?!\w)",
            accented,
            restored,
            flags=re.IGNORECASE,
        )
    if restored:
        restored = restored[0].upper() + restored[1:]
    return unicodedata.normalize("NFC", restored)


@lru_cache(maxsize=1)
def _load_base_corpus_seed() -> tuple[tuple[str, tuple[str, ...], np.ndarray], ...]:
    """Load precomputed base corpus tokens and L2-normalized vectors once per pytest session."""
    chunks = load_corpus_chunks(DATA_RAW_DIR)
    cached_keys, cached_vectors = _load_disk_cache(
        DATA_CACHE_DIR,
        EMBEDDING_MODEL,
        EMBEDDING_OUTPUT_DIM,
        provider="gemini",
    )
    key_to_row = {key: idx for idx, key in enumerate(cached_keys)}
    entries: list[tuple[str, tuple[str, ...], np.ndarray]] = []
    for ch in chunks:
        cache_key = compute_chunk_cache_key(
            raw_chunk_text=ch.text,
            embedding_model=EMBEDDING_MODEL,
            output_dim=EMBEDDING_OUTPUT_DIM,
            chunker_version=CHUNKER_VERSION,
            provider="gemini",
        )
        row_idx = key_to_row.get(cache_key)
        vec = (
            cached_vectors[row_idx].copy()
            if row_idx is not None
            else _hash_unit_vector(ch.text, EMBEDDING_OUTPUT_DIM)
        )
        tokens = tuple(tokenize_unaccented_bigrams(ch.text) or ["empty"])
        text_hash = hashlib.sha256(ch.text.encode("utf-8")).hexdigest()
        entries.append((text_hash, tokens, vec))
    return tuple(entries)


def _parse_context_chunks(user_prompt: str) -> list[tuple[str, str]]:
    """Extract (chunk_id, chunk_text) pairs verbatim from `NGỮ CẢNH ĐƯỢC CẤP:` block."""
    start_marker = "NGỮ CẢNH ĐƯỢC CẤP:\n"
    start_idx = user_prompt.find(start_marker)
    if start_idx < 0:
        return []
    rest = user_prompt[start_idx + len(start_marker) :]

    end_markers = (
        "\n\nLỊCH SỬ HỘI THOẠI:",
        "\n\nTRẠNG THÁI HỘI THOẠI:",
        "\n\n<user_style_preferences",
        "\n\nCÂU HỎI HIỆN TẠI:",
    )
    end_positions = [rest.find(m) for m in end_markers if rest.find(m) >= 0]
    context_section = rest[: min(end_positions)] if end_positions else rest

    raw_blocks = re.split(r"\n\n---\n\n(?=\[CHUNK\s+#)", context_section)
    parsed: list[tuple[str, str]] = []
    for block in raw_blocks:
        match = _CHUNK_HEADER_RE.match(block)
        if not match:
            continue
        chunk_id = match.group(1).strip()
        chunk_text = block[match.end() :].strip()
        if chunk_id and chunk_text:
            parsed.append((chunk_id, chunk_text))
    return parsed


def _extract_current_query(user_prompt: str) -> str:
    marker = "CÂU HỎI HIỆN TẠI:\n"
    idx = user_prompt.find(marker)
    if idx < 0:
        return user_prompt.strip()
    rest = user_prompt[idx + len(marker) :]
    repair_idx = rest.find("\n\nNHẮC SỬA LỖI TRÍCH DẪN:")
    return (rest[:repair_idx] if repair_idx >= 0 else rest).strip()


def _strip_breadcrumb_header(chunk_text: str) -> str:
    lines = chunk_text.splitlines()
    if lines and lines[0].strip().startswith("[") and lines[0].strip().endswith("]"):
        body = "\n".join(lines[1:]).strip()
        if body:
            return body
    return chunk_text.strip()


def _extract_verbatim_quote(chunk_text: str, body_text: str) -> str:
    """Pick a contiguous >=12-word verbatim substring from chunk body for strict verification."""
    for candidate_source in (body_text, chunk_text):
        flat = re.sub(r"\s+", " ", candidate_source).strip()
        words = flat.split(" ")
        if len(words) >= 12:
            quote = " ".join(words[:22]).strip()
            if count_quote_words(quote) >= 8:
                return quote
        if count_quote_words(flat) >= 8:
            return flat
    return re.sub(r"\s+", " ", chunk_text).strip()


class OfflineDeterministicClient:
    """Deterministic offline double for `google.genai.Client` with zero network I/O."""

    provider_name: str = "gemini"

    def __init__(self, *, dim: int = EMBEDDING_OUTPUT_DIM, seed_from_cache: bool = True) -> None:
        self.dim = dim
        self._doc_tokens: list[list[str]] = []
        self._doc_vectors: list[np.ndarray] = []
        self._seen_hashes: dict[str, int] = {}
        self._bm25: BM25Okapi | None = None
        self._bm25_dirty: bool = True
        self.embed_doc_calls: int = 0
        self.embed_query_calls: int = 0
        self.generate_calls: int = 0
        self.models = self

        if seed_from_cache and dim == EMBEDDING_OUTPUT_DIM:
            for text_hash, tokens, vec in _load_base_corpus_seed():
                self._seen_hashes[text_hash] = len(self._doc_tokens)
                self._doc_tokens.append(list(tokens))
                self._doc_vectors.append(vec)
            self._bm25_dirty = True

    def _register_doc_vector(self, text: str, vec: np.ndarray) -> None:
        text_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
        existing_idx = self._seen_hashes.get(text_hash)
        if existing_idx is not None:
            self._doc_vectors[existing_idx] = vec
            return
        self._seen_hashes[text_hash] = len(self._doc_tokens)
        self._doc_tokens.append(tokenize_unaccented_bigrams(text) or ["empty"])
        self._doc_vectors.append(vec)
        self._bm25_dirty = True

    def _embed_query_vector(self, query: str, dim: int) -> np.ndarray:
        if dim != self.dim or not self._doc_tokens:
            return _hash_unit_vector(f"query::{query}", dim)

        if self._bm25 is None or self._bm25_dirty:
            self._bm25 = BM25Okapi(self._doc_tokens)
            self._bm25_dirty = False

        q_tokens = tokenize_unaccented_bigrams(query)
        if not q_tokens:
            return _hash_unit_vector(f"empty::{query}", dim)

        scores = np.asarray(self._bm25.get_scores(q_tokens), dtype=np.float64)
        order = np.argsort(-scores, kind="mergesort")
        top_idx = int(order[0])
        top1_score = float(scores[top_idx])

        q_bigrams = {tok for tok in q_tokens if "_" in tok}
        c_bigrams = {tok for tok in self._doc_tokens[top_idx] if "_" in tok}
        bi_hits = len(q_bigrams & c_bigrams)
        bi_ratio = bi_hits / max(1, len(q_bigrams))

        # Principled domain relevance check separating real HR/HSE corpus hits from OOS queries
        is_in_domain = top1_score >= 32.0 and (
            (bi_hits >= 3 and bi_ratio >= 0.18) or (bi_hits >= 1 and bi_ratio >= 0.50)
        )
        if not is_in_domain:
            return _hash_unit_vector(f"oos::{query}", dim)

        acc = 0.85 * self._doc_vectors[top_idx].astype(np.float32)
        secondary_weights = (0.25, 0.15, 0.10)
        for rank_offset, sec_idx in enumerate(order[1:4]):
            sec_score = float(scores[int(sec_idx)])
            if sec_score >= 0.55 * top1_score:
                weight = secondary_weights[rank_offset] * float(sec_score / top1_score)
                acc = acc + weight * self._doc_vectors[int(sec_idx)].astype(np.float32)

        acc = acc + 0.15 * _hash_unit_vector(f"query_residual::{query}", dim)
        return l2_normalize(acc)

    def embed_content(
        self,
        *,
        model: str,
        contents: list[str] | str,
        config: Any = None,
    ) -> SimpleNamespace:
        out_dim = int(getattr(config, "output_dimensionality", None) or self.dim)
        task_type = str(getattr(config, "task_type", "") or "").upper()

        if isinstance(contents, str) or task_type == "RETRIEVAL_QUERY":
            query_text = contents if isinstance(contents, str) else " ".join(contents)
            self.embed_query_calls += 1
            vec = self._embed_query_vector(query_text, out_dim)
            return SimpleNamespace(embeddings=[SimpleNamespace(values=vec.tolist())])

        texts = list(contents)
        self.embed_doc_calls += 1
        embeddings = []
        for txt in texts:
            vec = _hash_unit_vector(f"doc::{txt}", out_dim)
            if out_dim == self.dim:
                self._register_doc_vector(txt, vec)
            embeddings.append(SimpleNamespace(values=vec.tolist()))
        return SimpleNamespace(embeddings=embeddings)

    def _rewrite_query_offline(self, prompt: str) -> str:
        cur_match = _REWRITER_CURRENT_RE.search(prompt)
        if cur_match:
            current = cur_match.group(1).strip().splitlines()[0].strip()
            prior_users = _REWRITER_HISTORY_USER_RE.findall(prompt)
            if prior_users:
                prior = prior_users[-1].strip()
                combined = f"{prior} {current}".strip()
                return unicodedata.normalize("NFC", combined)
            return _restore_vietnamese_accents_offline(current)

        unacc_match = _REWRITER_UNACCENTED_RE.search(prompt)
        if unacc_match:
            raw_q = unacc_match.group(1).strip().splitlines()[0].strip()
            return _restore_vietnamese_accents_offline(raw_q)

        first_line = prompt.strip().splitlines()[-1].strip() if prompt.strip() else ""
        return _restore_vietnamese_accents_offline(first_line)

    def _generate_grounded_structured(self, prompt: str) -> LLMGenerationOutput:
        chunks = _parse_context_chunks(prompt)
        if not chunks:
            return LLMGenerationOutput(
                intent="OUT_OF_SCOPE_OR_UNANSWERABLE",
                answer_friendly="Không tìm thấy ngữ cảnh chính sách phù hợp.",
                citations=[],
                follow_up_suggestions=[],
            )

        current_query = _extract_current_query(prompt)
        q_tokens = set(tokenize_unaccented_bigrams(current_query))
        q_bigrams = {t for t in q_tokens if "_" in t}

        def _chunk_rank_score(item: tuple[int, tuple[str, str]]) -> tuple[float, int]:
            rank_idx, (_, text) = item
            c_tokens = set(tokenize_unaccented_bigrams(text))
            uni_overlap = len((q_tokens - q_bigrams) & c_tokens)
            bi_overlap = len(q_bigrams & c_tokens)
            return (bi_overlap * 3.0 + uni_overlap, -rank_idx)

        _, (best_id, best_text) = max(enumerate(chunks), key=_chunk_rank_score)
        body_text = _strip_breadcrumb_header(best_text)
        quote = _extract_verbatim_quote(best_text, body_text)

        is_first_turn = "LƯỢT ĐẦU TIÊN" in prompt
        greeting = "Chào bạn, " if is_first_turn else ""
        answer_friendly = (
            f"{greeting}{body_text}\n\n"
            "Lưu ý: Quy định trên chỉ áp dụng trong phạm vi văn bản hiện hành đã nêu; "
            "nếu cần làm rõ thêm bạn có thể liên hệ Phòng Nhân sự nhé."
        )
        return LLMGenerationOutput(
            intent="GENERAL_POLICY",
            answer_friendly=answer_friendly,
            citations=[LLMCitationItem(chunk_id=best_id, verbatim_quote=quote)],
            follow_up_suggestions=[
                "Quy định này áp dụng cho đối tượng nào?",
                "Nếu cần làm rõ thêm tôi liên hệ ai?",
            ],
        )

    def generate_content(
        self,
        *,
        model: str,
        contents: object,
        config: Any = None,
    ) -> SimpleNamespace:
        self.generate_calls += 1
        prompt = str(contents)
        response_schema = getattr(config, "response_schema", None)
        if response_schema is LLMGenerationOutput:
            parsed = self._generate_grounded_structured(prompt)
            return SimpleNamespace(parsed=parsed, text=parsed.model_dump_json())
        rewritten = self._rewrite_query_offline(prompt)
        return SimpleNamespace(text=rewritten)


def _install_network_blocks(mp: pytest.MonkeyPatch) -> None:
    def _blocked_genai_client(*args: Any, **kwargs: Any) -> Any:
        raise RuntimeError(
            "Outbound google.genai.Client instantiation is blocked in offline test mode "
            "(CREMA_ALLOW_LIVE_LLM=0). Use the `crema_test_client` fixture or pass a mock client."
        )

    def _blocked_http_request(self: Any, request: httpx.Request) -> httpx.Response:
        raise RuntimeError(
            f"Outbound HTTP request to {request.url} is blocked in offline test mode "
            "(CREMA_ALLOW_LIVE_LLM=0)."
        )

    async def _blocked_async_http_request(self: Any, request: httpx.Request) -> httpx.Response:
        raise RuntimeError(
            f"Outbound async HTTP request to {request.url} is blocked in offline test mode "
            "(CREMA_ALLOW_LIVE_LLM=0)."
        )

    def _blocked_urlopen(url: Any, *args: Any, **kwargs: Any) -> Any:
        raise RuntimeError(
            f"Outbound urllib request to {url} is blocked in offline test mode "
            "(CREMA_ALLOW_LIVE_LLM=0)."
        )

    mp.setattr(genai.Client, "__init__", _blocked_genai_client)
    mp.setattr(httpx.HTTPTransport, "handle_request", _blocked_http_request)
    mp.setattr(httpx.AsyncHTTPTransport, "handle_async_request", _blocked_async_http_request)
    mp.setattr(urllib.request, "urlopen", _blocked_urlopen)


@pytest.hookimpl(tryfirst=True)
def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    """Attach `@pytest.mark.live` to legacy `*_live_*` tests so `-m "not live"` matches `-k "not live"`."""
    live_marker = pytest.mark.live
    live_token_re = re.compile(r"(?:^|_)live(?:_|$)", re.IGNORECASE)
    for item in items:
        if live_token_re.search(item.name) and not item.get_closest_marker("live"):
            item.add_marker(live_marker)


@pytest.fixture(scope="session", autouse=True)
def _session_offline_guard():
    """Enforce session-wide network blocking (including module-scoped fixtures) when offline."""
    if not _is_explicit_offline_mode():
        yield
        return

    mp = pytest.MonkeyPatch()
    _install_network_blocks(mp)
    if not os.getenv("HR_API_KEY", "").strip():
        mp.setenv("HR_API_KEY", "fixture-only-hr")
    if not os.getenv("ADMIN_API_KEY", "").strip():
        mp.setenv("ADMIN_API_KEY", "fixture-only-admin")
    try:
        yield
    finally:
        mp.undo()


@pytest.fixture(autouse=True)
def _per_test_offline_guard(request: pytest.FixtureRequest, monkeypatch: pytest.MonkeyPatch):
    """Block real external LLM/HTTP calls for every non-live test unless CREMA_ALLOW_LIVE_LLM=1."""
    is_live_test = request.node.get_closest_marker("live") is not None
    enforce_offline = not is_live_llm_allowed() or (
        not is_live_test and not _is_explicit_live_opt_in()
    )
    if not enforce_offline:
        return

    _install_network_blocks(monkeypatch)
    if not os.getenv("HR_API_KEY", "").strip():
        monkeypatch.setenv("HR_API_KEY", "fixture-only-hr")
    if not os.getenv("ADMIN_API_KEY", "").strip():
        monkeypatch.setenv("ADMIN_API_KEY", "fixture-only-admin")


@pytest.fixture(scope="module")
def crema_module_client() -> Any:
    """Return real GenAI client when CREMA_ALLOW_LIVE_LLM=1, else OfflineDeterministicClient."""
    if _is_explicit_live_opt_in():
        return get_genai_client()
    return OfflineDeterministicClient()


@pytest.fixture
def crema_test_client() -> Any:
    """Return isolated per-test client (live GenAI when CREMA_ALLOW_LIVE_LLM=1, else offline double)."""
    if _is_explicit_live_opt_in():
        return get_genai_client()
    return OfflineDeterministicClient()
