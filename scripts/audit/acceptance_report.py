"""Wave 3 user-journey acceptance evaluator (pure Python stdlib).

Evaluates each user journey strictly against executed official gate records and
supplementary review jobs, requiring real non-empty execution evidence.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any


def load_journey_map(path: Path) -> dict[str, Any]:
    """Load and validate the Wave 3 acceptance journey definition JSON."""
    file_path = Path(path)
    data = json.loads(file_path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"Journey map must be a JSON object: {file_path}")
    if not isinstance(data.get("journeys"), list):
        raise ValueError(f"Journey map missing 'journeys' list: {file_path}")
    return data


def _is_int_code(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _extract_explicit_evidence(record: dict[str, Any] | None) -> str | None:
    if not isinstance(record, dict):
        return None
    evidence = record.get("evidence")
    if isinstance(evidence, str) and evidence.strip():
        return evidence.strip()
    if isinstance(evidence, list):
        for item in evidence:
            if isinstance(item, str) and item.strip():
                return item.strip()
    return None


def _resolve_and_verify_log(
    *,
    source: str,
    gate_name: str,
    gate_record: dict[str, Any] | None,
    job_record: dict[str, Any] | None,
    official_report: dict[str, Any] | None,
    out_dir: Path | None,
) -> tuple[str | None, bool, str | None]:
    """Resolve the execution log path and verify non-empty evidence.

    Returns ``(log_str, is_valid, failure_reason)``.
    """
    log_str: str | None = None
    explicit_empty_log = False

    if source == "official":
        if isinstance(gate_record, dict) and "log" in gate_record:
            raw = gate_record.get("log")
            if isinstance(raw, str) and raw.strip():
                log_str = raw.strip()
            else:
                explicit_empty_log = True
        elif isinstance(job_record, dict) and "log" in job_record:
            raw = job_record.get("log")
            if isinstance(raw, str) and raw.strip():
                log_str = raw.strip()
            else:
                explicit_empty_log = True
        elif isinstance(official_report, dict) and "log" in official_report:
            raw = official_report.get("log")
            if isinstance(raw, str) and raw.strip():
                log_str = raw.strip()
            else:
                explicit_empty_log = True
        elif out_dir is not None:
            log_str = str(out_dir / "official.log")
    else:
        if isinstance(job_record, dict) and "log" in job_record:
            raw = job_record.get("log")
            if isinstance(raw, str) and raw.strip():
                log_str = raw.strip()
            else:
                explicit_empty_log = True
        elif out_dir is not None:
            log_str = str(out_dir / f"{gate_name}.log")

    if explicit_empty_log:
        return None, False, f"{source}:{gate_name}: log path is empty"

    if out_dir is not None:
        if not log_str:
            return None, False, f"{source}:{gate_name}: missing execution log path"
        log_path = Path(log_str)
        if not log_path.is_absolute():
            log_path = out_dir / log_path
        resolved_str = str(log_path)
        if not log_path.is_file():
            return resolved_str, False, f"{source}:{gate_name}: log file does not exist ({resolved_str})"
        try:
            size = log_path.stat().st_size
        except OSError as exc:
            return resolved_str, False, f"{source}:{gate_name}: unable to stat log file ({exc})"
        if size <= 0:
            return resolved_str, False, f"{source}:{gate_name}: log file is empty ({resolved_str})"
        return resolved_str, True, None

    # out_dir is None: still require non-empty log string or explicit evidence field.
    if not log_str:
        evidence = _extract_explicit_evidence(job_record)
        if not evidence and source == "official":
            evidence = _extract_explicit_evidence(official_report)
        if evidence:
            log_str = evidence
        else:
            return None, False, f"{source}:{gate_name}: missing execution log/evidence reference"

    maybe_path = Path(log_str)
    if maybe_path.is_file():
        try:
            if maybe_path.stat().st_size <= 0:
                return log_str, False, f"{source}:{gate_name}: log file is empty ({log_str})"
        except OSError as exc:
            return log_str, False, f"{source}:{gate_name}: unable to stat log file ({exc})"

    return log_str, True, None


def _select_official_gate(gates: list[Any], gate_name: str) -> dict[str, Any] | None:
    matches = [g for g in gates if isinstance(g, dict) and g.get("name") == gate_name]
    if not matches:
        return None
    # Prefer any skipped/unexecuted/failing match so duplicate records cannot hide a failure.
    for rec in matches:
        if rec.get("skipped") is True or rec.get("executed") is not True:
            return rec
        if rec.get("passed") is not True or not _is_int_code(rec.get("exit")) or rec.get("exit") != 0:
            return rec
    return matches[-1]


def evaluate_acceptance(
    journey_map: dict[str, Any],
    official_report: dict[str, Any] | None,
    job_results: dict[str, dict[str, Any]],
    out_dir: Path | None = None,
) -> dict[str, Any]:
    """Evaluate all acceptance journeys with strict execution and evidence checks."""
    out_path = Path(out_dir) if out_dir is not None else None
    jobs_map = job_results if isinstance(job_results, dict) else {}
    official_job = jobs_map.get("official") if isinstance(jobs_map.get("official"), dict) else None

    report = official_report if isinstance(official_report, dict) else {}
    official_gates = report.get("gates")
    official_report_valid = (
        report.get("schema_version") == 1
        and report.get("wave") in ("2", "all")
        and report.get("browser") is True
        and isinstance(official_gates, list)
        and bool(official_gates)
    )

    raw_journeys = journey_map.get("journeys")
    journeys_list = raw_journeys if isinstance(raw_journeys, list) else []

    evaluated_journeys: list[dict[str, Any]] = []

    for raw_journey in journeys_list:
        journey = raw_journey if isinstance(raw_journey, dict) else {}
        journey_id = str(journey.get("id", ""))
        title = str(journey.get("title", ""))
        actor = journey.get("actor", "")
        actions = journey.get("actions", [])
        expected_outcomes = journey.get("expected_outcomes", [])
        raw_required = journey.get("required_gates")

        resolved_gates: list[dict[str, Any]] = []
        evidence_logs: list[str] = []
        missing_gates: list[str] = []
        failed_gates: list[str] = []
        skipped_gates: list[str] = []
        unverified_gates: list[str] = []
        failure_reasons: list[str] = []

        if not isinstance(raw_required, list) or len(raw_required) == 0:
            failure_reasons.append(
                f"Journey '{journey_id}' has no required_gates and cannot vacuously pass."
            )
            evaluated_journeys.append(
                {
                    "id": journey_id,
                    "title": title,
                    "actor": actor,
                    "actions": actions,
                    "expected_outcomes": expected_outcomes,
                    "status": "failed",
                    "passed": False,
                    "exit": 1,
                    "required_gates": [],
                    "evidence_logs": [],
                    "missing_gates": [],
                    "failed_gates": [],
                    "skipped_gates": [],
                    "unverified_gates": [],
                    "failure_reasons": failure_reasons,
                }
            )
            continue

        for req in raw_required:
            if not isinstance(req, dict):
                label = str(req)
                unverified_gates.append(label)
                failure_reasons.append(f"Invalid required_gates entry: {label}")
                resolved_gates.append(
                    {
                        "source": "",
                        "gate": label,
                        "status": "unverified",
                        "executed": False,
                        "skipped": False,
                        "passed": False,
                        "exit": None,
                        "log": None,
                    }
                )
                continue

            source = str(req.get("source", ""))
            gate_name = str(req.get("gate", ""))

            if source not in ("official", "job") or not gate_name:
                label = gate_name or f"{source}:<empty>"
                unverified_gates.append(label)
                failure_reasons.append(
                    f"Invalid gate specification: source={source!r}, gate={gate_name!r}"
                )
                resolved_gates.append(
                    {
                        "source": source,
                        "gate": gate_name,
                        "status": "unverified",
                        "executed": False,
                        "skipped": False,
                        "passed": False,
                        "exit": None,
                        "log": None,
                    }
                )
                continue

            if source == "official":
                log_str, log_valid, log_reason = _resolve_and_verify_log(
                    source="official",
                    gate_name=gate_name,
                    gate_record=None,
                    job_record=official_job,
                    official_report=official_report,
                    out_dir=out_path,
                )

                if official_job is not None and official_job.get("skipped") is True:
                    skipped_gates.append(gate_name)
                    failure_reasons.append(
                        f"official:{gate_name}: official job was skipped"
                    )
                    resolved_gates.append(
                        {
                            "source": "official",
                            "gate": gate_name,
                            "status": "skipped",
                            "executed": False,
                            "skipped": True,
                            "passed": False,
                            "exit": None,
                            "log": log_str,
                        }
                    )
                    continue

                if official_job is not None and official_job.get("executed") is False:
                    unverified_gates.append(gate_name)
                    failure_reasons.append(
                        f"official:{gate_name}: official job was not executed"
                    )
                    resolved_gates.append(
                        {
                            "source": "official",
                            "gate": gate_name,
                            "status": "unverified",
                            "executed": False,
                            "skipped": False,
                            "passed": False,
                            "exit": None,
                            "log": log_str,
                        }
                    )
                    continue

                if not official_report_valid:
                    unverified_gates.append(gate_name)
                    failure_reasons.append(
                        f"official:{gate_name}: missing or invalid Wave 2 browser gate report"
                    )
                    resolved_gates.append(
                        {
                            "source": "official",
                            "gate": gate_name,
                            "status": "unverified",
                            "executed": False,
                            "skipped": False,
                            "passed": False,
                            "exit": None,
                            "log": log_str,
                        }
                    )
                    continue

                rec = _select_official_gate(official_gates or [], gate_name)
                if rec is None:
                    missing_gates.append(gate_name)
                    failure_reasons.append(
                        f"official:{gate_name}: required gate missing from official_report"
                    )
                    resolved_gates.append(
                        {
                            "source": "official",
                            "gate": gate_name,
                            "status": "missing",
                            "executed": False,
                            "skipped": False,
                            "passed": False,
                            "exit": None,
                            "log": log_str,
                        }
                    )
                    continue

                log_str, log_valid, log_reason = _resolve_and_verify_log(
                    source="official",
                    gate_name=gate_name,
                    gate_record=rec,
                    job_record=official_job,
                    official_report=official_report,
                    out_dir=out_path,
                )
            else:
                rec = jobs_map.get(gate_name)
                if not isinstance(rec, dict):
                    missing_gates.append(gate_name)
                    failure_reasons.append(
                        f"job:{gate_name}: required job missing from job_results"
                    )
                    resolved_gates.append(
                        {
                            "source": "job",
                            "gate": gate_name,
                            "status": "missing",
                            "executed": False,
                            "skipped": False,
                            "passed": False,
                            "exit": None,
                            "log": None,
                        }
                    )
                    continue

                log_str, log_valid, log_reason = _resolve_and_verify_log(
                    source="job",
                    gate_name=gate_name,
                    gate_record=None,
                    job_record=rec,
                    official_report=None,
                    out_dir=out_path,
                )

            executed = rec.get("executed") is True
            skipped = rec.get("skipped") is True
            raw_exit = rec.get("exit")
            exit_code = raw_exit if _is_int_code(raw_exit) else None
            rec_passed = rec.get("passed") is True

            if skipped:
                status = "skipped"
                gate_passed = False
                skipped_gates.append(gate_name)
                failure_reasons.append(f"{source}:{gate_name}: gate was skipped")
            elif not executed:
                status = "unverified"
                gate_passed = False
                unverified_gates.append(gate_name)
                failure_reasons.append(f"{source}:{gate_name}: gate was not executed")
            elif not (rec_passed and exit_code == 0):
                status = "failed"
                gate_passed = False
                failed_gates.append(gate_name)
                failure_reasons.append(
                    f"{source}:{gate_name}: gate failed (exit={exit_code}, passed={rec_passed})"
                )
            elif not log_valid:
                status = "unverified"
                gate_passed = False
                unverified_gates.append(gate_name)
                failure_reasons.append(
                    log_reason or f"{source}:{gate_name}: execution evidence not verified"
                )
            else:
                status = "passed"
                gate_passed = True
                if log_str and log_str not in evidence_logs:
                    evidence_logs.append(log_str)

            resolved_gates.append(
                {
                    "source": source,
                    "gate": gate_name,
                    "status": status,
                    "executed": executed,
                    "skipped": skipped,
                    "passed": gate_passed,
                    "exit": exit_code,
                    "log": log_str,
                }
            )

        journey_passed = (
            len(resolved_gates) > 0
            and not missing_gates
            and not failed_gates
            and not skipped_gates
            and not unverified_gates
            and all(item["passed"] is True for item in resolved_gates)
        )

        evaluated_journeys.append(
            {
                "id": journey_id,
                "title": title,
                "actor": actor,
                "actions": actions,
                "expected_outcomes": expected_outcomes,
                "status": "passed" if journey_passed else "failed",
                "passed": journey_passed,
                "exit": 0 if journey_passed else 1,
                "required_gates": resolved_gates,
                "evidence_logs": evidence_logs,
                "missing_gates": missing_gates,
                "failed_gates": failed_gates,
                "skipped_gates": skipped_gates,
                "unverified_gates": unverified_gates,
                "failure_reasons": failure_reasons,
            }
        )

    overall_passed = bool(evaluated_journeys) and all(
        journey["passed"] is True for journey in evaluated_journeys
    )

    return {
        "schema_version": journey_map.get("schema_version", 1),
        "wave": str(journey_map.get("wave", "3")),
        "passed": overall_passed,
        "exit": 0 if overall_passed else 1,
        "total_journeys": len(evaluated_journeys),
        "passed_journeys": sum(1 for j in evaluated_journeys if j["passed"]),
        "failed_journeys": sum(1 for j in evaluated_journeys if not j["passed"]),
        "crema_methodology": journey_map.get("crema_methodology", {}),
        "journeys": evaluated_journeys,
    }
