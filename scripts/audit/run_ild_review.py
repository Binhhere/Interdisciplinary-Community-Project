"""Run extra acceptance checks on a disposable, credential-free copy.
Usage: python scripts/audit/run_ild_review.py --out ../evidence/final
The original gate is mandatory. Failures remain failures in the summary.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from time import monotonic

ROOT = Path(__file__).resolve().parents[2]
AUDIT = ROOT / "scripts/audit"
CREMA = ROOT / "apps/crema-rag"
VIEWPORTS = "1280:light,1024:light,768:dark,390:dark"

if str(AUDIT) not in sys.path:
    sys.path.insert(0, str(AUDIT))
from acceptance_report import evaluate_acceptance, load_journey_map


def build_wave_jobs(wave: str, py: str, out: Path) -> list[tuple[str, list[str]]]:
    """Return ordered review jobs for the requested wave."""
    if wave in ("1", "2"):
        wave_args = ["--wave", wave] + (["--browser"] if wave == "2" else [])
        return [
            ("official", [py, str(AUDIT / "run_all_gates.py"), *wave_args]),
            ("mock", [py, str(CREMA / "eval/eval_personalization_and_injection.py"), "--mock"]),
            ("retrieval", [py, str(AUDIT / "verify_crema_retrieval.py")]),
            ("states", ["node", "--test", str(AUDIT / "verify_hr_states.mjs")]),
            ("approval", ["node", "--test", str(AUDIT / "verify_approval_consistency.mjs")]),
            ("ui", [py, str(AUDIT / "verify_wave1_crema_hr_ui.py"), "--widths", VIEWPORTS, "--shots", str(out / "ui")]),
            ("touch", [py, str(AUDIT / "verify_wave1_touch.py"), "--out", str(out / "touch")]),
        ]
    if wave == "3":
        return [
            (
                "official",
                [
                    py,
                    str(AUDIT / "run_all_gates.py"),
                    "--wave",
                    "2",
                    "--browser",
                    "--json-out",
                    str(out / "official_gates.json"),
                ],
            ),
            ("mock", [py, str(CREMA / "eval/eval_personalization_and_injection.py"), "--mock"]),
            ("retrieval", [py, str(AUDIT / "verify_crema_retrieval.py")]),
            ("ui", [py, str(AUDIT / "verify_wave1_crema_hr_ui.py"), "--widths", VIEWPORTS, "--shots", str(out / "ui")]),
            ("touch", [py, str(AUDIT / "verify_wave1_touch.py"), "--out", str(out / "touch")]),
        ]
    raise ValueError(f"Unsupported wave: {wave}")


def _load_optional_json_dict(path: Path) -> dict | None:
    if not path.is_file():
        return None
    try:
        parsed = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    return parsed if isinstance(parsed, dict) else None


def main(argv: list[str] | None = None) -> int:
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out", type=Path, required=True)
    cli.add_argument("--wave", choices=["1", "2", "3"], default="1")
    args = cli.parse_args(argv)
    out = args.out.resolve()
    env_dirs = (ROOT, CREMA, ROOT / "apps/crema-rag", ROOT / "apps/portal")
    if (ROOT / ".git").exists() or any((d / ".env").exists() for d in env_dirs):
        cli.error("Use a separate source-only snapshot, without Git metadata or .env files.")
    out.mkdir(parents=True, exist_ok=False)
    # Do not propagate developer credentials, database URLs or real service endpoints.
    allowed = {"SYSTEMROOT", "WINDIR", "PATH", "PATHEXT", "TMP", "TEMP", "TMPDIR", "APPDATA",
               "LOCALAPPDATA", "USERPROFILE", "HOME", "PROGRAMFILES", "PROGRAMFILES(X86)",
               "PROGRAMDATA", "COMSPEC", "PLAYWRIGHT_BROWSERS_PATH", "LANG", "LC_ALL"}
    env = {k: v for k, v in os.environ.items() if k.upper() in allowed}
    env.update(PYTHONIOENCODING="utf-8", PYTHONUTF8="1", CREMA_ALLOW_LIVE_LLM="0",
               HR_API_KEY="fixture-only-hr", ADMIN_API_KEY="fixture-only-admin",
               CREMA_BACKEND_URL="http://127.0.0.1:1", DB_BACKEND="sqlite")
    py = sys.executable
    jobs = build_wave_jobs(args.wave, py, out)
    results: dict[str, dict] = {}
    if args.wave == "2":
        required = ["verify_it_console_ui.py", "verify_live_hr_chat_ui.py", "verify_cc_bcc_ui.py"]
        absent = [name for name in required if not (AUDIT / name).is_file()]
        results["wave2_coverage"] = {"exit": int(bool(absent)), "missing": absent}
    for name, cmd in jobs:
        log_path = out / f"{name}.log"
        start = monotonic()
        with log_path.open("w", encoding="utf-8") as log:
            try:
                rc = subprocess.run(cmd, cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT).returncode
            except OSError as exc:
                print(exc, file=log)
                rc = 1
        info: dict[str, object] = {
            "log": str(log_path),
            "executed": True,
            "skipped": False,
            "exit": rc,
            "seconds": round(monotonic() - start, 2),
            "passed": rc == 0,
        }
        if args.wave == "3" and name == "official":
            info["gates_json"] = str(out / "official_gates.json")
        if name == "retrieval" and not rc:
            # Snapshot-specific regression floor, not an estimate of live AI accuracy.
            text = log_path.read_text(encoding="utf-8", errors="replace")
            m = re.search(r"^overall: hit@1=(\d+)/34 hit@3=(\d+)/34 hit@5=(\d+)/34 ", text, re.M)
            inv = re.search(r"^invalid gold labels:\s*(\d+)\s*$", text, re.M)
            if (
                not m
                or any(int(n) < floor for n, floor in zip(m.groups(), (21, 32, 32)))
                or not inv
                or int(inv.group(1)) != 0
            ):
                info.update(
                    exit=1,
                    passed=False,
                    reason="Review baseline: 34 items, hit@1/3/5 at least 21/32/32 and invalid gold labels == 0.",
                )
        results[name] = info
        print(name, info, flush=True)
        if args.wave == "3":
            (out / "summary.json").write_text(
                json.dumps({"schema_version": 1, "wave": "3", "jobs": results}, indent=2) + "\n",
                encoding="utf-8",
            )
        else:
            (out / "summary.json").write_text(json.dumps(results, indent=2), encoding="utf-8")

    job_failures = [name for name, info in results.items() if info["exit"]]
    if args.wave == "3":
        journey_map = load_journey_map(AUDIT / "acceptance_journeys.json")
        official_report = _load_optional_json_dict(out / "official_gates.json")
        acceptance = evaluate_acceptance(journey_map, official_report, results, out_dir=out)
        overall_passed = (not job_failures) and (acceptance["exit"] == 0) and bool(acceptance["passed"])
        summary = {
            "schema_version": acceptance["schema_version"],
            "wave": "3",
            "passed": overall_passed,
            "exit": 0 if overall_passed else 1,
            "jobs": results,
            "journeys": acceptance["journeys"],
            "acceptance": acceptance,
        }
        (out / "summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
        failures = list(job_failures)
        if acceptance["exit"] != 0:
            failures.append("acceptance")
        print("FAILED: " + ", ".join(failures) if failures else "PASS")
        return 0 if overall_passed else 1

    print("FAILED: " + ", ".join(job_failures) if job_failures else "PASS")
    return int(bool(job_failures))


if __name__ == "__main__":
    sys.exit(main())
