"""Unified wave-based quality gate runner for iLD Together Portal.

Usage:
  python scripts/audit/run_all_gates.py --wave 0
  python scripts/audit/run_all_gates.py --wave 1
  python scripts/audit/run_all_gates.py --wave 2 --browser
  python scripts/audit/run_all_gates.py --wave all --browser
"""
from __future__ import annotations

from argparse import ArgumentParser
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
    return (wave, name, passed, elapsed)


def main() -> int:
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
    args = cli.parse_args()

    results: list[tuple[str, str, bool, float]] = []
    started_all = monotonic()

    # --- Wave 0: Static invariants, build, server RBAC, prototype logic, shared news ---
    results.append(
        run_gate("W0", "lint_portal_invariants.py", [sys.executable, str(AUDIT / "lint_portal_invariants.py")])
    )
    build_res = run_gate("W0", "apps/portal/build.py", [sys.executable, str(PORTAL / "build.py")])
    results.append(build_res)

    if build_res[2]:
        match_ok = artifacts_match()
        print(
            f"[W0] Built HTML parity check: {'PASS' if match_ok else 'FAIL'}",
            flush=True,
        )
        results.append(("W0", "Built HTML parity check", match_ok, 0.0))

    results.append(
        run_gate("W0", "verify_portal_build.py", [sys.executable, str(AUDIT / "verify_portal_build.py")])
    )
    results.append(
        run_gate("W0", "test_server_rbac.mjs", ["node", "--test", str(AUDIT / "test_server_rbac.mjs")])
    )
    results.append(
        run_gate("W0", "test_portal_auth.mjs", ["node", "--test", str(AUDIT / "test_portal_auth.mjs")])
    )
    results.append(
        run_gate(
            "W0",
            "verify_approval_consistency.mjs",
            ["node", "--test", str(AUDIT / "verify_approval_consistency.mjs")],
        )
    )
    results.append(
        run_gate("W0", "verify_hr_states.mjs", ["node", "--test", str(AUDIT / "verify_hr_states.mjs")])
    )
    results.append(
        run_gate("W0", "verify_prototype.js", ["node", str(AUDIT / "verify_prototype.js")])
    )
    results.append(
        run_gate("W0", "verify_overview_samples.js", ["node", str(AUDIT / "verify_overview_samples.js")])
    )
    results.append(
        run_gate("W0", "verify_news_demo.mjs", ["node", "--test", str(AUDIT / "verify_news_demo.mjs")])
    )

    # --- Wave 1: Deterministic mocked Crema RAG backend tests (offline, credential-free) ---
    if args.wave in ("1", "2", "all"):
        crema_py = resolve_crema_python()
        results.append(
            run_gate(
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
        )

    # --- Wave 2 / all: Full browser suites when --browser is enabled ---
    if args.wave in ("2", "all"):
        if args.browser:
            suites = list(BROWSER_SUITES) + [
                s for s in OPTIONAL_WAVE2_BROWSER_SUITES if (ROOT / AUDIT / s).is_file()
            ]
            suites.append("verify_individual_access_ui.py")
            for suite in suites:
                extra_args = ["1280", "1024", "768", "390"] if suite == "verify_recruitment_e2e.py" else []
                results.append(
                    run_gate("W2", suite, [sys.executable, str(AUDIT / suite), *extra_args])
                )
        else:
            print(
                "\n[W2] Browser suites skipped (pass --browser to include Playwright UI/E2E suites).",
                flush=True,
            )

    total = len(results)
    passed = sum(1 for _, _, ok, _ in results if ok)
    elapsed_all = monotonic() - started_all

    print("\n============================================================")
    print(f"  GATE SUMMARY (wave={args.wave}, browser={args.browser})")
    print("============================================================")
    for wave, name, ok, dur in results:
        status = "PASS" if ok else "FAIL"
        print(f"  [{status}] [{wave}] {name:<44} {dur:>5.1f}s")
    print("------------------------------------------------------------")
    print(f"  Result: {passed}/{total} gates passed in {elapsed_all:.1f}s")
    print("============================================================")

    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
