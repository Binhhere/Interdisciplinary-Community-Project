"""Build and run the local iLD portal quality gates from one command."""
from argparse import ArgumentParser
from pathlib import Path
from subprocess import run
import os
import sys
from time import monotonic

ROOT = Path(__file__).resolve().parents[2]
AUDIT = Path('scripts/audit')
PORTAL = Path('apps/portal')
BROWSER_SUITES = (
    'verify_portal_typography.py', 'verify_portal_surfaces.py', 'verify_ui_polish.py', 'verify_ui_edge_data.py', 'verify_employee_overview.py',
    'verify_ticket_workflow.py', 'verify_submit_motion.py', 'verify_ticket_desk_filter.py', 'verify_sla_report_ui.py', 'verify_recruitment_e2e.py',
    'verify_talent_pool_workflow.py',
    'verify_news_categories_ui.py', 'verify_news_picker.py', 'verify_shared_selects.py', 'verify_news_media_ui.py', 'verify_news_reactions.py',
    'verify_news_shared_ui.py',
    'verify_crema_feedback.py', 'verify_recognition_workflow.py',
    'verify_birthday_delivery.py',
    'verify_recognition_masthead.py', 'verify_recruitment_overview_ui.py',
)


def run_check(name, args):
    started = monotonic()
    print(f'\n== {name} ==', flush=True)
    try:
        code = run(args, cwd=ROOT, env={**os.environ, 'PYTHONIOENCODING':'utf-8'}).returncode
    except OSError as error:
        print(error, flush=True)
        code = 1
    print(f'{name}: {"PASS" if code == 0 else "FAIL"} ({monotonic()-started:.1f}s)', flush=True)
    return code == 0


def artifacts_match():
    paths = (PORTAL/'index.html', PORTAL/'index.demo.html',
             Path('dist_netlify/index.html'), Path('dist_netlify/index.demo.html'))
    if any(not (ROOT/path).is_file() for path in paths):
        return False
    built = (ROOT/paths[0]).read_bytes()
    return bool(built) and b'INJECT_SCRIPTS' not in built and all(
        built == (ROOT/path).read_bytes() for path in paths[1:]
    )


def main():
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('--browser',action='store_true',help='Include Playwright UI and workflow suites.')
    cli.add_argument('--skip-build',action='store_true',help='Check an already generated, matching build.')
    args = cli.parse_args()
    if not args.skip_build and not run_check('Portal build',[sys.executable,str(PORTAL/'build.py')]):
        return 1
    if not artifacts_match():
        print('FAIL: Missing, incomplete or mismatched generated portal HTML.',file=sys.stderr)
        return 1
    results = [
        run_check('Atomic build output',[sys.executable,str(AUDIT/'verify_portal_build.py')]),
        run_check('Portal rules',['node',str(AUDIT/'verify_prototype.js')]),
        run_check('Overview migration',['node',str(AUDIT/'verify_overview_samples.js')]),
        run_check('Source copy audit',[sys.executable,str(AUDIT/'audit_forbidden_terms.py')]),
        run_check('Shared News server',['node','--test',str(AUDIT/'verify_news_demo.mjs')]),
    ]
    if args.browser:
        for suite in BROWSER_SUITES:
            sizes = ['1280', '1024', '768', '390'] if suite == 'verify_recruitment_e2e.py' else []
            results.append(run_check(suite,[sys.executable,str(AUDIT/suite),*sizes]))
    print(f'\n{sum(results)}/{len(results)} suites passed.',flush=True)
    return 0 if all(results) else 1

if __name__=='__main__':
    sys.exit(main())
