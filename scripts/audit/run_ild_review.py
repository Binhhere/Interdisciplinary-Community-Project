"""Run extra acceptance checks on a disposable, credential-free copy.
Usage: python scripts/audit/run_ild_review.py --out ../evidence/final
The original gate is mandatory. Failures remain failures in the summary.
"""
from __future__ import annotations
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
from time import monotonic

ROOT = Path(__file__).resolve().parents[2]
AUDIT = ROOT / "scripts/audit"
CREMA = ROOT / "apps/crema-rag"
VIEWPORTS = "1280:light,1024:light,768:dark,390:dark"


def main() -> int:
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out", type=Path, required=True)
    cli.add_argument("--wave", choices=["1", "2"], default="1")
    args = cli.parse_args()
    out = args.out.resolve()
    if (ROOT / ".git").exists() or any((d / ".env").exists() for d in (ROOT, CREMA, ROOT / "apps/portal")):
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
    wave_args = ["--wave",args.wave] + (["--browser"] if args.wave=="2" else [])
    jobs = [
        ("official", [py, AUDIT/"run_all_gates.py", *wave_args]),
        ("mock", [py, CREMA/"eval/eval_personalization_and_injection.py", "--mock"]),
        ("retrieval", [py, AUDIT/"verify_crema_retrieval.py"]),
        ("states", ["node", "--test", AUDIT/"verify_hr_states.mjs"]),
        ("approval", ["node", "--test", AUDIT/"verify_approval_consistency.mjs"]),
        ("ui", [py, AUDIT/"verify_wave1_crema_hr_ui.py", "--widths", VIEWPORTS, "--shots", out/"ui"]),
        ("touch", [py, AUDIT/"verify_wave1_touch.py", "--out", out/"touch"]),
    ]
    results = {}
    if args.wave=="2":
        required = ["verify_it_console_ui.py", "verify_live_hr_chat_ui.py", "verify_cc_bcc_ui.py"]
        absent = [name for name in required if not (AUDIT/name).is_file()]
        results["wave2_coverage"] = {"exit":int(bool(absent)), "missing":absent}
    for name, cmd in jobs:
        start = monotonic()
        with (out/f"{name}.log").open("w", encoding="utf-8") as log:
            try:
                rc = subprocess.run(cmd, cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT).returncode
            except OSError as exc:
                print(exc, file=log)
                rc = 1
        info = {"exit":rc,"seconds":round(monotonic()-start,2)}
        if name=="retrieval" and not rc:
            # Snapshot-specific regression floor, not an estimate of live AI accuracy.
            import re
            text = (out/"retrieval.log").read_text(encoding="utf-8",errors="replace")
            m = re.search(r"^overall: hit@1=(\d+)/34 hit@3=(\d+)/34 hit@5=(\d+)/34 ",text,re.M)
            if not m or any(int(n)<floor for n,floor in zip(m.groups(),(21,32,32))):
                info.update(exit=1, reason="Review baseline: 34 items, hit@1/3/5 at least 21/32/32.")
        results[name] = info
        print(name, info, flush=True)
        (out/"summary.json").write_text(json.dumps(results,indent=2),encoding="utf-8")
    failures = [name for name, info in results.items() if info["exit"]]
    print("FAILED: " + ", ".join(failures) if failures else "PASS")
    return int(bool(failures))


if __name__=="__main__":
    sys.exit(main())
