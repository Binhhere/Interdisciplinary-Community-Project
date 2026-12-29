"""Measure Crema's lexical retrieval on the complete local corpus and frozen labels."""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean
from typing import TYPE_CHECKING, Any
from unittest.mock import patch

import numpy as np
from rank_bm25 import BM25Okapi

if TYPE_CHECKING:
    from src.models import Chunk


def summarize(group: str, ranks: list[int | None]) -> None:
    hits = [sum(rank is not None and rank <= k for rank in ranks) for k in (1, 3, 5)]
    reciprocal_rank = mean(1 / rank if rank is not None else 0 for rank in ranks)
    print(
        f"{group}: hit@1={hits[0]}/{len(ranks)} hit@3={hits[1]}/{len(ranks)} "
        f"hit@5={hits[2]}/{len(ranks)} mrr={reciprocal_rank:.4f}"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--repo-root", type=Path, default=Path(__file__).resolve().parents[2],
        help="repository root containing apps/crema-rag",
    )
    args = parser.parse_args()
    app = args.repo_root.resolve() / "apps" / "crema-rag"
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(app))
    # Keep environment file loading disabled even when auditing a checkout that has one.
    with patch("dotenv.load_dotenv"):
        from src.chunker import chunk_document
        from src.indexer import SUPPORTED_EXTENSIONS
        from src.loader import load_document
        from src.retriever import _expand_everyday_synonyms, tokenize_unaccented_bigrams

    eval_dir = app / "eval"
    paths = [
        path
        for folder in (app / "data" / "raw", app / "data" / "ingested")
        for path in sorted(folder.iterdir())
        if path.is_file() and path.suffix.lower() in SUPPORTED_EXTENSIONS
    ]
    # Include the tracked hot-ingest fixture as an additional retrieval competitor.
    paths.append(eval_dir / "extra_05_so_tay_nha_thau.docx")
    chunks: list[Chunk] = []
    for path in paths:
        document_chunks = chunk_document(load_document(path))
        print(f"corpus {path.relative_to(app).as_posix()}: {len(document_chunks)} chunks")
        if not document_chunks:
            raise ValueError(f"No chunks from {path.name}")
        chunks.extend(document_chunks)
    print(f"corpus total: {len(chunks)} chunks in {len(paths)} files")

    rows: list[dict[str, Any]] = json.loads(
        (eval_dir / "heldout_test_set.json").read_text(encoding="utf-8")
    )
    actions = Counter(row["expected_action"] for row in rows)
    print(f"heldout rows: {len(rows)}; action counts: {dict(sorted(actions.items()))}")
    print("method: Crema synonym expansion and BM25 tokenizer; current turn only")
    bm25 = BM25Okapi([tokenize_unaccented_bigrams(chunk.text) or ["empty"] for chunk in chunks])
    corpus_labels = {(chunk.doc_id, chunk.section_code) for chunk in chunks}
    rank_groups: dict[str, list[int | None]] = defaultdict(list)
    invalid_labels = 0

    for row in rows:
        if row["expected_action"] != "ANSWERED":
            continue
        tokens = tokenize_unaccented_bigrams(_expand_everyday_synonyms(row["query"]))
        scores = bm25.get_scores(tokens)
        # Source order breaks ties. Only positive BM25 candidates count as retrieved.
        order = [index for index in np.argsort(-scores, kind="stable") if scores[index] > 0]
        gold_doc = row["gold_doc_id"]
        clauses = row["acceptable_clauses"] or [row["gold_clause"]]
        gold = {(gold_doc, clause) for clause in clauses if clause}
        if not gold.intersection(corpus_labels):
            invalid_labels += 1
            print(f"invalid gold label: {row['id']} {sorted(gold)}")

        ranked_labels = [(chunks[index].doc_id, chunks[index].section_code) for index in order]
        rank = next((position for position, label in enumerate(ranked_labels, 1) if label in gold), None)
        rank_groups["overall"].append(rank)
        rank_groups[row["slice"]].append(rank)
        top5 = ",".join(chunks[index].chunk_id for index in order[:5])
        print(f"{row['id']} {row['slice']} first_gold_rank={rank or '-'} top5={top5}")

    for group, ranks in rank_groups.items():
        summarize(group, ranks)
    print(f"invalid gold labels: {invalid_labels}")
    return int(bool(invalid_labels) or not rank_groups)


if __name__ == "__main__":
    sys.exit(main())
