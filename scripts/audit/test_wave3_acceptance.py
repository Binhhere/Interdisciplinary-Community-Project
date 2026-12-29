"""Deterministic Wave 3 acceptance harness tests (Python stdlib unittest only).

Covers:
1. acceptance_journeys.json schema, cross-checks against run_all_gates.py and
   run_ild_review.py, Crema methodology constraints, and AGENTS.md terminology.
2. acceptance_report.evaluate_acceptance deterministic pass/fail/skip/unverified
   and empty-gate anti-vacuous-pass matrix.
3. run_ild_review.py CLI wave support, Wave 1/2/3 job deduplication, and
   clean-snapshot (.git / .env) rejection.
4. run_all_gates.py --wave 0 --json-out structured report verification.
"""
from __future__ import annotations

import ast
import copy
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

AUDIT_DIR = Path(__file__).resolve().parent
ROOT = AUDIT_DIR.parents[1]
JOURNEYS_PATH = AUDIT_DIR / "acceptance_journeys.json"
RUN_ALL_GATES_PATH = AUDIT_DIR / "run_all_gates.py"
RUN_ILD_REVIEW_PATH = AUDIT_DIR / "run_ild_review.py"

if str(AUDIT_DIR) not in sys.path:
    sys.path.insert(0, str(AUDIT_DIR))

EXPECTED_JOURNEY_IDS: tuple[str, ...] = (
    "individual_login_and_shared_device",
    "anonymous_ticket_lookup",
    "hr_live_chat_and_ticket_escalation",
    "cc_bcc_permissions",
    "crema_citations_and_hr_fallback",
)

FORBIDDEN_TERM_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\bcông nhân\b", re.IGNORECASE), "công nhân"),
    (re.compile(r"\bworker\b", re.IGNORECASE), "worker"),
    (re.compile(r"\boperator\b", re.IGNORECASE), "operator"),
    (re.compile(r"\blabour\b", re.IGNORECASE), "labour"),
    (re.compile(r"\bca làm\b", re.IGNORECASE), "ca làm"),
    (re.compile(r"\bca kíp\b", re.IGNORECASE), "ca kíp"),
    (re.compile(r"\bca trực\b", re.IGNORECASE), "ca trực"),
    (re.compile(r"\bđổi ca\b", re.IGNORECASE), "đổi ca"),
    (re.compile(r"\btrưởng ca\b", re.IGNORECASE), "trưởng ca"),
    (re.compile(r"\bgiao ca\b", re.IGNORECASE), "giao ca"),
    (re.compile(r"\b3 ca\b", re.IGNORECASE), "3 ca"),
    (re.compile(r"\brotating shift\b", re.IGNORECASE), "rotating shift"),
    (re.compile(r"\bshifts?\b", re.IGNORECASE), "shift/shifts"),
    (re.compile(r"\bmã băm\b", re.IGNORECASE), "mã băm"),
    (re.compile(r"\bkiosk\b", re.IGNORECASE), "kiosk"),
)


def _extract_official_gate_names() -> set[str]:
    """Extract all official gate names declared in scripts/audit/run_all_gates.py."""
    import run_all_gates

    source = RUN_ALL_GATES_PATH.read_text(encoding="utf-8")
    tree = ast.parse(source, filename=str(RUN_ALL_GATES_PATH))
    names: set[str] = set()

    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            func = node.func
            func_name = (
                func.id
                if isinstance(func, ast.Name)
                else func.attr
                if isinstance(func, ast.Attribute)
                else ""
            )
            if func_name in ("run_gate", "run_and_record"):
                if len(node.args) >= 2 and isinstance(node.args[1], ast.Constant) and isinstance(node.args[1].value, str):
                    names.add(node.args[1].value)
                for kw in node.keywords:
                    if kw.arg == "name" and isinstance(kw.value, ast.Constant) and isinstance(kw.value.value, str):
                        names.add(kw.value.value)
            elif func_name == "append":
                if (
                    len(node.args) == 1
                    and isinstance(node.args[0], ast.Constant)
                    and isinstance(node.args[0].value, str)
                    and node.args[0].value.endswith((".py", ".mjs", ".js"))
                ):
                    names.add(node.args[0].value)

    if "Built HTML parity check" in source:
        names.add("Built HTML parity check")

    for suite in getattr(run_all_gates, "BROWSER_SUITES", ()):
        names.add(str(suite))
    for suite in getattr(run_all_gates, "OPTIONAL_WAVE2_BROWSER_SUITES", ()):
        if (AUDIT_DIR / suite).is_file():
            names.add(str(suite))
    for attr in ("WAVE2_BROWSER_SUITES", "REQUIRED_WAVE2_BROWSER_SUITES", "EXTRA_WAVE2_BROWSER_SUITES"):
        for suite in getattr(run_all_gates, attr, ()):
            names.add(str(suite))

    if hasattr(run_all_gates, "wave2_browser_suites") and callable(run_all_gates.wave2_browser_suites):
        for suite in run_all_gates.wave2_browser_suites():
            names.add(str(suite))

    return names


def _gate_list_mentions(entries: list, gate_name: str, source: str | None = None) -> bool:
    """Return True if a failure/missing/skipped/unverified list references gate_name."""
    for item in entries:
        if isinstance(item, str):
            if item == gate_name or (source and item == f"{source}:{gate_name}") or gate_name in item:
                return True
        elif isinstance(item, dict):
            if item.get("gate") == gate_name and (source is None or item.get("source") in (None, source)):
                return True
    return False


def _journey_by_id(report: dict, journey_id: str) -> dict:
    for item in report.get("journeys", []):
        if item.get("id") == journey_id:
            return item
    raise AssertionError(f"Journey not found in acceptance report: {journey_id}")


def _build_passing_fixture(journey_map: dict, out_dir: Path) -> tuple[dict, dict[str, dict]]:
    """Build deterministic passing official_report, job_results, and non-empty log files."""
    official_gates: list[dict] = []
    seen_official: set[str] = set()
    seen_jobs: set[str] = {"official"}

    for journey in journey_map["journeys"]:
        for req in journey["required_gates"]:
            if req["source"] == "official":
                if req["gate"] not in seen_official:
                    seen_official.add(req["gate"])
                    wave = "W1" if "pytest" in req["gate"] else (
                        "W2" if req["gate"].endswith("_ui.py") or req["gate"] == "verify_crema_feedback.py" else "W0"
                    )
                    official_gates.append(
                        {
                            "wave": wave,
                            "name": req["gate"],
                            "executed": True,
                            "skipped": False,
                            "passed": True,
                            "exit": 0,
                            "seconds": 0.4,
                        }
                    )
            elif req["source"] == "job":
                seen_jobs.add(req["gate"])

    official_report = {
        "schema_version": 1,
        "wave": "2",
        "browser": True,
        "total": len(official_gates),
        "passed": len(official_gates),
        "failed": 0,
        "exit": 0,
        "seconds": round(len(official_gates) * 0.4, 2),
        "gates": official_gates,
    }

    gates_json_path = out_dir / "official_gates.json"
    gates_json_path.write_text(json.dumps(official_report, indent=2), encoding="utf-8")

    job_results: dict[str, dict] = {}
    for job_name in sorted(seen_jobs):
        log_path = out_dir / f"{job_name}.log"
        log_path.write_text(f"[{job_name}] PASS\n", encoding="utf-8")
        entry: dict = {
            "exit": 0,
            "seconds": 0.5,
            "executed": True,
            "skipped": False,
            "passed": True,
            "log": str(log_path),
        }
        if job_name == "official":
            entry["gates_json"] = str(gates_json_path)
        job_results[job_name] = entry

    return official_report, job_results


class TestAcceptanceJourneysIntegrity(unittest.TestCase):
    def setUp(self) -> None:
        self.assertTrue(
            JOURNEYS_PATH.is_file(),
            f"Missing required journey specification: {JOURNEYS_PATH}",
        )
        self.raw_text = JOURNEYS_PATH.read_text(encoding="utf-8")
        self.data = json.loads(self.raw_text)

    def test_valid_schema_and_exact_five_journeys(self) -> None:
        import acceptance_report

        loaded = acceptance_report.load_journey_map(JOURNEYS_PATH)
        self.assertEqual(loaded, self.data)
        self.assertEqual(self.data.get("schema_version"), 1)
        self.assertEqual(str(self.data.get("wave")), "3")

        journeys = self.data.get("journeys")
        self.assertIsInstance(journeys, list)
        self.assertEqual(len(journeys), 5)

        ids = [j.get("id") for j in journeys]
        self.assertEqual(len(set(ids)), 5, "Journey IDs must be unique")
        self.assertEqual(set(ids), set(EXPECTED_JOURNEY_IDS))

    def test_required_journey_fields_are_non_empty(self) -> None:
        for journey in self.data["journeys"]:
            jid = journey.get("id", "<missing>")
            self.assertIsInstance(journey.get("title"), str, f"{jid}: title must be str")
            self.assertTrue(journey["title"].strip(), f"{jid}: title must be non-empty")

            actor = journey.get("actor")
            self.assertIsInstance(actor, str, f"{jid}: actor must be str")
            self.assertTrue(actor.strip(), f"{jid}: actor must be non-empty")

            actions = journey.get("actions")
            if isinstance(actions, str):
                self.assertTrue(actions.strip(), f"{jid}: actions string must be non-empty")
            else:
                self.assertIsInstance(actions, list, f"{jid}: actions must be str or list")
                self.assertGreater(len(actions), 0, f"{jid}: actions list must be non-empty")
                self.assertTrue(
                    all(isinstance(item, str) and item.strip() for item in actions),
                    f"{jid}: every action must be a non-empty string",
                )

            outcomes = journey.get("expected_outcomes")
            self.assertIsInstance(outcomes, list, f"{jid}: expected_outcomes must be list")
            self.assertGreater(len(outcomes), 0, f"{jid}: expected_outcomes must be non-empty")
            self.assertTrue(
                all(isinstance(item, str) and item.strip() for item in outcomes),
                f"{jid}: every expected_outcome must be a non-empty string",
            )

            req_gates = journey.get("required_gates")
            self.assertIsInstance(req_gates, list, f"{jid}: required_gates must be list")
            self.assertGreater(len(req_gates), 0, f"{jid}: required_gates must be non-empty")
            for req in req_gates:
                self.assertIsInstance(req, dict, f"{jid}: required_gates entry must be dict")
                self.assertIn(req.get("source"), ("official", "job"), f"{jid}: invalid source {req}")
                self.assertIsInstance(req.get("gate"), str, f"{jid}: gate name must be str")
                self.assertTrue(req["gate"].strip(), f"{jid}: gate name must be non-empty")

            evidence = journey.get("evidence")
            self.assertIsInstance(evidence, list, f"{jid}: evidence must be list")
            self.assertGreater(len(evidence), 0, f"{jid}: evidence must be non-empty")
            self.assertTrue(
                all(isinstance(item, str) and item.strip() for item in evidence),
                f"{jid}: every evidence item must be a non-empty string",
            )

    def test_official_gates_crosscheck_against_run_all_gates(self) -> None:
        actual_official_gates = _extract_official_gate_names()
        self.assertGreater(len(actual_official_gates), 10)

        checked_count = 0
        for journey in self.data["journeys"]:
            for req in journey["required_gates"]:
                if req["source"] == "official":
                    checked_count += 1
                    self.assertIn(
                        req["gate"],
                        actual_official_gates,
                        f"Journey {journey['id']} references unknown official gate {req['gate']!r}",
                    )
        self.assertGreater(checked_count, 0)

    def test_job_gates_crosscheck_against_wave3_jobs(self) -> None:
        import run_ild_review

        with tempfile.TemporaryDirectory() as tmp:
            wave3_jobs = run_ild_review.build_wave_jobs("3", sys.executable, Path(tmp))
        wave3_job_names = {name for name, _cmd in wave3_jobs}
        self.assertEqual(wave3_job_names, {"official", "mock", "retrieval", "ui", "touch"})

        checked_count = 0
        for journey in self.data["journeys"]:
            for req in journey["required_gates"]:
                if req["source"] == "job":
                    checked_count += 1
                    self.assertIn(
                        req["gate"],
                        wave3_job_names,
                        f"Journey {journey['id']} references unknown Wave 3 job {req['gate']!r}",
                    )
        self.assertGreater(checked_count, 0)

    def test_crema_methodology_contains_required_facts(self) -> None:
        methodology = self.data.get("crema_methodology")
        self.assertIsNotNone(methodology, "acceptance_journeys.json must include crema_methodology")
        serialized = json.dumps(methodology, ensure_ascii=False)
        lower = serialized.lower()

        self.assertIn("bm25", lower, "crema_methodology must explicitly mention BM25")
        self.assertIn("lexical", lower, "crema_methodology must explicitly mention lexical retrieval")
        self.assertIn("34", serialized, "crema_methodology must mention 34-item baseline")
        self.assertIn("21", serialized, "crema_methodology must mention hit@1 baseline 21")
        self.assertGreaterEqual(
            serialized.count("32"),
            2,
            "crema_methodology must mention hit@3=32 and hit@5=32 baseline floors",
        )
        self.assertIn(
            "CREMA_ALLOW_LIVE_LLM=0",
            serialized,
            "crema_methodology must mention CREMA_ALLOW_LIVE_LLM=0",
        )
        self.assertIn("mock", lower, "crema_methodology must separate mock from live")
        self.assertIn("live", lower, "crema_methodology must separate mock from live")
        self.assertTrue(
            "held-out" in lower or "heldout" in lower,
            "crema_methodology must mention held-out evaluation set",
        )
        self.assertTrue(
            any(tok in lower for tok in ("preserv", "unchanged", "frozen", "giữ nguyên")),
            "crema_methodology must state that the held-out set is preserved",
        )

    def test_zero_forbidden_terms_from_agents_md(self) -> None:
        violations: list[str] = []
        for pattern, label in FORBIDDEN_TERM_PATTERNS:
            match = pattern.search(self.raw_text)
            if match:
                violations.append(f"{label} (matched {match.group(0)!r})")
        self.assertEqual(
            violations,
            [],
            f"Forbidden AGENTS.md terms found in acceptance_journeys.json: {violations}",
        )


class TestEvaluateAcceptanceMatrix(unittest.TestCase):
    def setUp(self) -> None:
        import acceptance_report

        self.acceptance_report = acceptance_report
        self.journey_map = acceptance_report.load_journey_map(JOURNEYS_PATH)

    def test_a_full_pass_with_non_empty_logs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )

            self.assertTrue(result["passed"])
            self.assertEqual(result["exit"], 0)
            self.assertEqual(len(result["journeys"]), 5)

            for journey in result["journeys"]:
                jid = journey["id"]
                self.assertTrue(journey["passed"], f"{jid} should pass")
                self.assertEqual(journey["exit"], 0, f"{jid} exit should be 0")
                self.assertEqual(journey["missing_gates"], [])
                self.assertEqual(journey["failed_gates"], [])
                self.assertEqual(journey["skipped_gates"], [])
                self.assertEqual(journey["unverified_gates"], [])
                self.assertEqual(journey["failure_reasons"], [])
                self.assertTrue(journey["evidence_logs"], f"{jid} must record evidence_logs")
                for log_path_str in journey["evidence_logs"]:
                    log_path = Path(log_path_str)
                    self.assertTrue(log_path.is_file(), f"Recorded log missing: {log_path}")
                    self.assertGreater(log_path.stat().st_size, 0)
                for req in journey["required_gates"]:
                    self.assertTrue(req.get("log"), f"{jid}: resolved gate missing log path: {req}")

    def test_official_evidence_requires_browser_gate_metadata(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            for key, value in (("schema_version", 2), ("wave", "1"), ("browser", False)):
                with self.subTest(key=key, value=value):
                    result = self.acceptance_report.evaluate_acceptance(
                        self.journey_map, {**official_report, key: value}, job_results, out_dir=out_dir
                    )
                    self.assertFalse(result["passed"])
                    self.assertTrue(all(journey["unverified_gates"] for journey in result["journeys"]))

    def test_b_missing_required_official_gate_fails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            official_report["gates"] = [
                g for g in official_report["gates"] if g["name"] != "verify_cc_bcc_ui.py"
            ]

            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)

            cc_journey = _journey_by_id(result, "cc_bcc_permissions")
            self.assertFalse(cc_journey["passed"])
            self.assertNotEqual(cc_journey["exit"], 0)
            self.assertTrue(
                _gate_list_mentions(cc_journey["missing_gates"], "verify_cc_bcc_ui.py", "official"),
                f"Expected verify_cc_bcc_ui.py in missing_gates, got {cc_journey['missing_gates']}",
            )
            self.assertTrue(_journey_by_id(result, "individual_login_and_shared_device")["passed"])

    def test_c_missing_required_supplementary_job_fails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            del job_results["retrieval"]

            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)

            crema_journey = _journey_by_id(result, "crema_citations_and_hr_fallback")
            self.assertFalse(crema_journey["passed"])
            self.assertNotEqual(crema_journey["exit"], 0)
            self.assertTrue(
                _gate_list_mentions(crema_journey["missing_gates"], "retrieval", "job"),
                f"Expected retrieval in missing_gates, got {crema_journey['missing_gates']}",
            )
            self.assertTrue(_journey_by_id(result, "cc_bcc_permissions")["passed"])

    def test_d_failed_gate_fails_affected_journeys(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            for gate in official_report["gates"]:
                if gate["name"] == "test_portal_auth.mjs":
                    gate["exit"] = 1
                    gate["passed"] = False

            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            for jid in ("individual_login_and_shared_device", "anonymous_ticket_lookup"):
                journey = _journey_by_id(result, jid)
                self.assertFalse(journey["passed"])
                self.assertNotEqual(journey["exit"], 0)
                self.assertTrue(
                    _gate_list_mentions(journey["failed_gates"], "test_portal_auth.mjs", "official"),
                    f"{jid}: expected test_portal_auth.mjs in failed_gates, got {journey['failed_gates']}",
                )

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            job_results["mock"]["exit"] = 1
            job_results["mock"]["passed"] = False

            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            crema_journey = _journey_by_id(result, "crema_citations_and_hr_fallback")
            self.assertFalse(crema_journey["passed"])
            self.assertTrue(
                _gate_list_mentions(crema_journey["failed_gates"], "mock", "job"),
                f"Expected mock in failed_gates, got {crema_journey['failed_gates']}",
            )

    def test_e_skipped_gate_fails_affected_journeys(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            for gate in official_report["gates"]:
                if gate["name"] == "verify_live_hr_chat_ui.py":
                    gate["executed"] = False
                    gate["skipped"] = True
                    gate["passed"] = False
                    gate["exit"] = None

            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            hr_journey = _journey_by_id(result, "hr_live_chat_and_ticket_escalation")
            self.assertFalse(hr_journey["passed"])
            self.assertTrue(
                _gate_list_mentions(hr_journey["skipped_gates"], "verify_live_hr_chat_ui.py", "official"),
                f"Expected verify_live_hr_chat_ui.py in skipped_gates, got {hr_journey['skipped_gates']}",
            )

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            job_results["touch"]["executed"] = False
            job_results["touch"]["skipped"] = True
            job_results["touch"]["passed"] = False
            job_results["touch"]["exit"] = None

            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            for jid in ("hr_live_chat_and_ticket_escalation", "crema_citations_and_hr_fallback"):
                journey = _journey_by_id(result, jid)
                self.assertFalse(journey["passed"])
                self.assertTrue(
                    _gate_list_mentions(journey["skipped_gates"], "touch", "job"),
                    f"{jid}: expected touch in skipped_gates, got {journey['skipped_gates']}",
                )

    def test_f_missing_or_empty_execution_evidence_fails_as_unverified(self) -> None:
        # 1. official_report is None
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            _, job_results = _build_passing_fixture(self.journey_map, out_dir)
            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                None,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            for jid in EXPECTED_JOURNEY_IDS:
                journey = _journey_by_id(result, jid)
                self.assertFalse(journey["passed"])
                self.assertTrue(
                    journey["unverified_gates"],
                    f"{jid}: expected non-empty unverified_gates when official_report is None",
                )

        # 2. Missing supplementary log file on disk
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            (out_dir / "retrieval.log").unlink()
            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            crema_journey = _journey_by_id(result, "crema_citations_and_hr_fallback")
            self.assertFalse(crema_journey["passed"])
            self.assertTrue(
                _gate_list_mentions(crema_journey["unverified_gates"], "retrieval", "job"),
                f"Expected retrieval in unverified_gates, got {crema_journey['unverified_gates']}",
            )

        # 3. Missing official.log file on disk
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            (out_dir / "official.log").unlink()
            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            cc_journey = _journey_by_id(result, "cc_bcc_permissions")
            self.assertFalse(cc_journey["passed"])
            self.assertTrue(cc_journey["unverified_gates"])

        # 4. 0-byte supplementary log file
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            (out_dir / "ui.log").write_bytes(b"")
            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            for jid in ("hr_live_chat_and_ticket_escalation", "crema_citations_and_hr_fallback"):
                journey = _journey_by_id(result, jid)
                self.assertFalse(journey["passed"])
                self.assertTrue(
                    _gate_list_mentions(journey["unverified_gates"], "ui", "job"),
                    f"{jid}: expected ui in unverified_gates for 0-byte log, got {journey['unverified_gates']}",
                )

        # 5. 0-byte official.log file
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            (out_dir / "official.log").write_bytes(b"")
            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            login_journey = _journey_by_id(result, "individual_login_and_shared_device")
            self.assertFalse(login_journey["passed"])
            self.assertTrue(login_journey["unverified_gates"])

        # 6. out_dir=None and blank log path on job result
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            job_results["mock"]["log"] = ""
            result = self.acceptance_report.evaluate_acceptance(
                self.journey_map,
                official_report,
                job_results,
                out_dir=None,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            crema_journey = _journey_by_id(result, "crema_citations_and_hr_fallback")
            self.assertFalse(crema_journey["passed"])
            self.assertTrue(
                _gate_list_mentions(crema_journey["unverified_gates"], "mock", "job"),
                f"Expected mock in unverified_gates when log is empty, got {crema_journey['unverified_gates']}",
            )

    def test_g_empty_required_gates_cannot_vacuously_pass(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            official_report, job_results = _build_passing_fixture(self.journey_map, out_dir)
            mutated = copy.deepcopy(self.journey_map)
            mutated["journeys"][0]["required_gates"] = []

            result = self.acceptance_report.evaluate_acceptance(
                mutated,
                official_report,
                job_results,
                out_dir=out_dir,
            )
            self.assertFalse(result["passed"])
            self.assertNotEqual(result["exit"], 0)
            affected = _journey_by_id(result, mutated["journeys"][0]["id"])
            self.assertFalse(affected["passed"])
            self.assertNotEqual(affected["exit"], 0)
            self.assertTrue(affected["failure_reasons"])


class TestRunIldReviewUnits(unittest.TestCase):
    def test_cli_accepts_wave_1_2_3_and_rejects_invalid(self) -> None:
        help_proc = subprocess.run(
            [sys.executable, str(RUN_ILD_REVIEW_PATH), "--help"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        self.assertEqual(help_proc.returncode, 0, help_proc.stderr)
        self.assertIn("{1,2,3}", help_proc.stdout)

        with tempfile.TemporaryDirectory() as tmp:
            for valid_wave in ("1", "2", "3"):
                out_target = Path(tmp) / f"w{valid_wave}"
                proc = subprocess.run(
                    [sys.executable, str(RUN_ILD_REVIEW_PATH), "--wave", valid_wave, "--out", str(out_target)],
                    cwd=ROOT,
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                )
                # In the git worktree, argparse accepts the wave and then clean-snapshot check rejects .git.
                self.assertNotEqual(proc.returncode, 0)
                self.assertNotIn("invalid choice", proc.stderr.lower())
                self.assertFalse(out_target.exists())

            invalid_out = Path(tmp) / "w4"
            invalid_proc = subprocess.run(
                [sys.executable, str(RUN_ILD_REVIEW_PATH), "--wave", "4", "--out", str(invalid_out)],
                cwd=ROOT,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
            )
            self.assertEqual(invalid_proc.returncode, 2)
            self.assertIn("invalid choice", invalid_proc.stderr.lower())

    def test_build_wave_jobs_wave3_deduplicates_and_sets_json_out(self) -> None:
        import run_ild_review

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            jobs = run_ild_review.build_wave_jobs("3", sys.executable, out_dir)

        names = [name for name, _cmd in jobs]
        self.assertEqual(names.count("official"), 1)
        self.assertEqual(names, ["official", "mock", "retrieval", "ui", "touch"])
        self.assertNotIn("states", names)
        self.assertNotIn("approval", names)

        official_cmd = [str(part) for part in dict(jobs)["official"]]
        self.assertTrue(any(part.endswith("run_all_gates.py") for part in official_cmd))
        self.assertIn("--wave", official_cmd)
        self.assertEqual(official_cmd[official_cmd.index("--wave") + 1], "2")
        self.assertIn("--browser", official_cmd)
        self.assertIn("--json-out", official_cmd)
        self.assertEqual(
            Path(official_cmd[official_cmd.index("--json-out") + 1]),
            out_dir / "official_gates.json",
        )

    def test_build_wave_jobs_wave1_and_wave2_preserve_legacy_seven(self) -> None:
        import run_ild_review

        expected_legacy = ["official", "mock", "retrieval", "states", "approval", "ui", "touch"]
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp)
            jobs_w1 = run_ild_review.build_wave_jobs("1", sys.executable, out_dir)
            jobs_w2 = run_ild_review.build_wave_jobs("2", sys.executable, out_dir)

        self.assertEqual([name for name, _ in jobs_w1], expected_legacy)
        self.assertEqual([name for name, _ in jobs_w2], expected_legacy)

        w1_official = [str(part) for part in dict(jobs_w1)["official"]]
        self.assertEqual(w1_official[w1_official.index("--wave") + 1], "1")
        self.assertNotIn("--browser", w1_official)

        w2_official = [str(part) for part in dict(jobs_w2)["official"]]
        self.assertEqual(w2_official[w2_official.index("--wave") + 1], "2")
        self.assertIn("--browser", w2_official)

    def test_clean_snapshot_rejects_git_and_env(self) -> None:
        report_src = AUDIT_DIR / "acceptance_report.py"

        # 1. Directory with .git (using isolated temp snapshot copy + .git marker)
        with tempfile.TemporaryDirectory() as tmp:
            snap = Path(tmp) / "snap_git"
            audit_copy = snap / "scripts" / "audit"
            audit_copy.mkdir(parents=True, exist_ok=True)
            script_copy = audit_copy / "run_ild_review.py"
            shutil.copy2(RUN_ILD_REVIEW_PATH, script_copy)
            shutil.copy2(report_src, audit_copy / "acceptance_report.py")
            (snap / ".git").mkdir()

            out_target = Path(tmp) / "out_git"
            proc = subprocess.run(
                [sys.executable, str(script_copy), "--wave", "3", "--out", str(out_target)],
                cwd=snap,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
            )
            self.assertNotEqual(proc.returncode, 0)
            self.assertNotIn("Traceback", proc.stderr)
            self.assertIn("snapshot", proc.stderr.lower())
            self.assertFalse(out_target.exists())

        # 2. Directories with .env (root, apps/crema-rag, apps/portal) and NO .git
        for rel_env in (Path(".env"), Path("apps/crema-rag/.env"), Path("apps/portal/.env")):
            with self.subTest(env_path=str(rel_env)):
                with tempfile.TemporaryDirectory() as tmp:
                    snap = Path(tmp) / "snap_env"
                    audit_copy = snap / "scripts" / "audit"
                    audit_copy.mkdir(parents=True, exist_ok=True)
                    script_copy = audit_copy / "run_ild_review.py"
                    shutil.copy2(RUN_ILD_REVIEW_PATH, script_copy)
                    shutil.copy2(report_src, audit_copy / "acceptance_report.py")
                    env_file = snap / rel_env
                    env_file.parent.mkdir(parents=True, exist_ok=True)
                    env_file.write_text("DUMMY_SECRET=1\n", encoding="utf-8")

                    out_target = Path(tmp) / "out_env"
                    proc = subprocess.run(
                        [sys.executable, str(script_copy), "--wave", "3", "--out", str(out_target)],
                        cwd=snap,
                        capture_output=True,
                        text=True,
                        encoding="utf-8",
                        errors="replace",
                    )
                    self.assertNotEqual(proc.returncode, 0)
                    self.assertNotIn("Traceback", proc.stderr)
                    self.assertIn("snapshot", proc.stderr.lower())
                    self.assertFalse(out_target.exists())


class TestRunAllGatesWave0JsonOut(unittest.TestCase):
    def test_wave0_json_out_subprocess_schema_and_pass(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            json_out = Path(tmp) / "nested" / "wave0_gates.json"
            env = dict(os.environ)
            env["PYTHONIOENCODING"] = "utf-8"

            proc = subprocess.run(
                [
                    sys.executable,
                    str(RUN_ALL_GATES_PATH),
                    "--wave",
                    "0",
                    "--json-out",
                    str(json_out),
                ],
                cwd=ROOT,
                env=env,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
            )
            self.assertEqual(
                proc.returncode,
                0,
                f"run_all_gates.py --wave 0 --json-out failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}",
            )
            self.assertTrue(json_out.is_file(), f"Expected JSON report at {json_out}")
            payload = json.loads(json_out.read_text(encoding="utf-8"))

            self.assertEqual(str(payload.get("wave")), "0")
            self.assertFalse(payload.get("browser"))
            self.assertEqual(payload.get("exit"), 0)
            self.assertEqual(payload.get("failed"), 0)
            self.assertGreater(payload.get("total", 0), 0)
            self.assertEqual(payload.get("passed"), payload.get("total"))

            gates = payload.get("gates")
            self.assertIsInstance(gates, list)
            self.assertEqual(len(gates), payload["total"])

            required_keys = {"wave", "name", "executed", "skipped", "passed", "exit", "seconds"}
            gate_names: set[str] = set()
            for gate in gates:
                self.assertTrue(
                    required_keys.issubset(gate.keys()),
                    f"Gate entry missing keys {required_keys - set(gate.keys())}: {gate}",
                )
                self.assertTrue(gate["executed"], f"W0 gate not executed: {gate}")
                self.assertFalse(gate["skipped"], f"W0 gate unexpectedly skipped: {gate}")
                self.assertTrue(gate["passed"], f"W0 gate failed: {gate}")
                self.assertEqual(gate["exit"], 0, f"W0 gate exit != 0: {gate}")
                self.assertIsInstance(gate["seconds"], (int, float))
                self.assertGreaterEqual(gate["seconds"], 0)
                gate_names.add(gate["name"])

            for expected_w0 in (
                "lint_portal_invariants.py",
                "test_server_rbac.mjs",
                "test_portal_auth.mjs",
                "verify_hr_states.mjs",
                "verify_approval_consistency.mjs",
            ):
                self.assertIn(expected_w0, gate_names)


if __name__ == "__main__":
    unittest.main()
