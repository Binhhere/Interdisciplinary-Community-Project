"""Unified wave-based quality gate runner for iLD Together Portal.

Usage:
  python scripts/audit/run_all_gates.py --wave 0
  python scripts/audit/run_all_gates.py --wave 1
  python scripts/audit/run_all_gates.py --wave 2 --browser
  python scripts/audit/run_all_gates.py --wave all --browser
"""
from __future__ import annotations

from argparse import ArgumentParser
import json
import os
from pathlib import Path
from subprocess import run
import sys
from time import monotonic

ROOT = Path(__file__).resolve().parents[2]
AUDIT = Path("scripts/audit")
PORTAL = Path("apps/portal")
CREMA_RAG = Path("apps/crema-rag")

BROWSER_SUITES: tuple[str, ...] = (
    "verify_portal_typography.py",
    "verify_portal_surfaces.py",
    "verify_ui_polish.py",
    "verify_ui_edge_data.py",
    "verify_employee_overview.py",
    "verify_ticket_workflow.py",
    "verify_submit_motion.py",
    "verify_ticket_desk_filter.py",
    "verify_sla_report_ui.py",
    "verify_recruitment_e2e.py",
    "verify_talent_pool_workflow.py",
    "verify_news_categories_ui.py",
    "verify_news_picker.py",
    "verify_shared_selects.py",
    "verify_news_media_ui.py",
    "verify_news_reactions.py",
    "verify_news_shared_ui.py",
    "verify_crema_feedback.py",
    "verify_recognition_workflow.py",
    "verify_birthday_delivery.py",
    "verify_recognition_masthead.py",
    "verify_recruitment_overview_ui.py",
)

OPTIONAL_WAVE2_BROWSER_SUITES: tuple[str, ...] = (
    "verify_it_console_ui.py",
    "verify_live_hr_chat_ui.py",
    "verify_cc_bcc_ui.py",
)


def artifacts_match() -> bool:
    paths = (
        PORTAL / "index.html",
        PORTAL / "index.demo.html",
        Path("dist_netlify/index.html"),
        Path("dist_netlify/index.demo.html"),
    )
    if any(not (ROOT / path).is_file() for path in paths):
        return False
    built = (ROOT / paths[0]).read_bytes()
    return bool(built) and b"INJECT_SCRIPTS" not in built and all(
        built == (ROOT / path).read_bytes() for path in paths[1:]
    )


def resolve_crema_python() -> str:
    candidates = (
        ROOT / CREMA_RAG / ".venv" / "Scripts" / "python.exe",
        ROOT / CREMA_RAG / ".venv" / "bin" / "python",
        ROOT / CREMA_RAG / "venv" / "Scripts" / "python.exe",
        ROOT / CREMA_RAG / "venv" / "bin" / "python",
    )
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    return sys.executable


def wave2_browser_suites() -> list[str]:
    suites = list(BROWSER_SUITES) + [
        s for s in OPTIONAL_WAVE2_BROWSER_SUITES if (ROOT / AUDIT / s).is_file()
    ]
    suites.append("verify_individual_access_ui.py")
    return suites


def _exec_gate(
    wave: str,
    name: str,
    cmd: list[str],
    *,
    cwd: Path = ROOT,
    extra_env: dict[str, str] | None = None,
    strip_env_keys: tuple[str, ...] = (),
    strip_env_prefixes: tuple[str, ...] = (),
) -> tuple[str, str, bool, int, float]:
    started = monotonic()
    print(f"\n== [{wave}] {name} ==", flush=True)
    strip_keys_upper = {k.upper() for k in strip_env_keys}
    strip_prefixes_upper = tuple(p.upper() for p in strip_env_prefixes)
    env = {
        k: v
        for k, v in os.environ.items()
        if k.upper() not in strip_keys_upper
        and not any(k.upper().startswith(prefix) for prefix in strip_prefixes_upper)
    }
    env["PYTHONIOENCODING"] = "utf-8"
    if extra_env:
        env.update(extra_env)
    try:
        code = run(cmd, cwd=cwd, env=env).returncode
    except OSError as error:
        print(f"ERROR launching gate: {error}", flush=True)
        code = 1
    elapsed = monotonic() - started
    passed = code == 0
    print(f"[{wave}] {name}: {'PASS' if passed else 'FAIL'} ({elapsed:.1f}s)", flush=True)
    return (wave, name, passed, code, elapsed)


def run_gate(
    wave: str,
    name: str,
    cmd: list[str],
    *,
    cwd: Path = ROOT,
    extra_env: dict[str, str] | None = None,
    strip_env_keys: tuple[str, ...] = (),
    strip_env_prefixes: tuple[str, ...] = (),
) -> tuple[str, str, bool, float]:
    wave_out, name_out, passed, _code, elapsed = _exec_gate(
        wave,
        name,
        cmd,
        cwd=cwd,
        extra_env=extra_env,
        strip_env_keys=strip_env_keys,
        strip_env_prefixes=strip_env_prefixes,
    )
    return (wave_out, name_out, passed, elapsed)


def main(argv: list[str] | None = None) -> int:
    cli = ArgumentParser(description="Run iLD Together Portal wave-based quality gates.")
    cli.add_argument(
        "--wave",
        choices=("0", "1", "2", "all"),
        default="all",
        help="Target gate wave (0, 1, 2, or all). Default: all.",
    )
    cli.add_argument(
        "--browser",
        action="store_true",
        help="Include Playwright full browser UI & E2E suites (Wave 2 / all).",
    )
    cli.add_argument(
        "--json-out",
        type=Path,
        default=None,
        help="Optional path to write structured gate execution results as JSON.",
    )
    args = cli.parse_args(argv)

    results: list[tuple[str, str, bool, float]] = []
    gate_records: list[dict[str, object]] = []
    started_all = monotonic()

    def run_and_record(
        wave: str,
        name: str,
        cmd: list[str],
        *,
        cwd: Path = ROOT,
        extra_env: dict[str, str] | None = None,
        strip_env_keys: tuple[str, ...] = (),
        strip_env_prefixes: tuple[str, ...] = (),
    ) -> tuple[str, str, bool, float]:
        wave_out, name_out, passed, code, elapsed = _exec_gate(
            wave,
            name,
            cmd,
            cwd=cwd,
            extra_env=extra_env,
            strip_env_keys=strip_env_keys,
            strip_env_prefixes=strip_env_prefixes,
        )
        res = (wave_out, name_out, passed, elapsed)
        results.append(res)
        gate_records.append(
            {
                "wave": wave_out,
                "name": name_out,
                "executed": True,
                "skipped": False,
                "passed": passed,
                "exit": code,
                "seconds": round(elapsed, 2),
            }
        )
        return res

    # --- Wave 0: Static invariants, build, server RBAC, prototype logic, shared news ---
    run_and_record("W0", "lint_portal_invariants.py", [sys.executable, str(AUDIT / "lint_portal_invariants.py")])
    build_res = run_and_record("W0", "apps/portal/build.py", [sys.executable, str(PORTAL / "build.py")])

    if build_res[2]:
        match_ok = artifacts_match()
        print(
            f"[W0] Built HTML parity check: {'PASS' if match_ok else 'FAIL'}",
            flush=True,
        )
        results.append(("W0", "Built HTML parity check", match_ok, 0.0))
        gate_records.append(
            {
                "wave": "W0",
                "name": "Built HTML parity check",
                "executed": True,
                "skipped": False,
                "passed": match_ok,
                "exit": 0 if match_ok else 1,
                "seconds": 0.0,
            }
        )

    run_and_record("W0", "verify_portal_build.py", [sys.executable, str(AUDIT / "verify_portal_build.py")])
    run_and_record("W0", "test_server_rbac.mjs", ["node", "--test", str(AUDIT / "test_server_rbac.mjs")])
    run_and_record("W0", "test_portal_auth.mjs", ["node", "--test", str(AUDIT / "test_portal_auth.mjs")])
    run_and_record(
        "W0",
        "verify_approval_consistency.mjs",
        ["node", "--test", str(AUDIT / "verify_approval_consistency.mjs")],
    )
    run_and_record("W0", "verify_hr_states.mjs", ["node", "--test", str(AUDIT / "verify_hr_states.mjs")])
    run_and_record("W0", "verify_prototype.js", ["node", str(AUDIT / "verify_prototype.js")])
    run_and_record("W0", "verify_overview_samples.js", ["node", str(AUDIT / "verify_overview_samples.js")])
    run_and_record("W0", "verify_news_demo.mjs", ["node", "--test", str(AUDIT / "verify_news_demo.mjs")])

    # --- Wave 1: Deterministic mocked Crema RAG backend tests (offline, credential-free) ---
    if args.wave in ("1", "2", "all"):
        crema_py = resolve_crema_python()
        run_and_record(
            "W1",
            "pytest apps/crema-rag/tests -m \"not live\" -q",
            [crema_py, "-m", "pytest", "tests", "-m", "not live", "-q"],
            cwd=ROOT / CREMA_RAG,
            strip_env_keys=("AZURE_OPENAI_API_KEY",),
            strip_env_prefixes=("GEMINI_API_KEY",),
            extra_env={
                "CREMA_ALLOW_LIVE_LLM": "0",
                "CREMA_SKIP_DOTENV": "1",
                "HR_API_KEY": "fixture-only-hr",
                "ADMIN_API_KEY": "fixture-only-admin",
                "PYTHONPATH": str(ROOT / CREMA_RAG),
            },
        )

    # --- Wave 2 / all: Full browser suites when --browser is enabled ---
    if args.wave in ("2", "all"):
        suites = wave2_browser_suites()
        if args.browser:
            for suite in suites:
                extra_args = ["1280", "1024", "768", "390"] if suite == "verify_recruitment_e2e.py" else []
                run_and_record("W2", suite, [sys.executable, str(AUDIT / suite), *extra_args])
        else:
            print(
                "\n[W2] Browser suites skipped (pass --browser to include Playwright UI/E2E suites).",
                flush=True,
            )
            for suite in suites:
                gate_records.append(
                    {
                        "wave": "W2",
                        "name": suite,
                        "executed": False,
                        "skipped": True,
                        "passed": False,
                        "exit": None,
                        "seconds": 0.0,
                    }
                )

    total = len(results)
    passed = sum(1 for _, _, ok, _ in results if ok)
    failed = total - passed
    elapsed_all = monotonic() - started_all
    exit_code = 0 if passed == total else 1

    print("\n============================================================")
    print(f"  GATE SUMMARY (wave={args.wave}, browser={args.browser})")
    print("============================================================")
    for wave, name, ok, dur in results:
        status = "PASS" if ok else "FAIL"
        print(f"  [{status}] [{wave}] {name:<44} {dur:>5.1f}s")
    print("------------------------------------------------------------")
    print(f"  Result: {passed}/{total} gates passed in {elapsed_all:.1f}s")
    print("============================================================")

    if args.json_out is not None:
        json_path = Path(args.json_out)
        json_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "schema_version": 1,
            "wave": args.wave,
            "browser": bool(args.browser),
            "total": total,
            "passed": passed,
            "failed": failed,
            "exit": exit_code,
            "seconds": round(elapsed_all, 2),
            "gates": gate_records,
        }
        json_path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    return exit_code


if __name__ == "__main__":
    sys.exit(main())
