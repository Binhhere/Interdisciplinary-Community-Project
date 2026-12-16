import os, re

scripts_dir = r'apps/portal/src/scripts'
files = sorted(os.listdir(scripts_dir))

def search_term(pattern):
    print(f"\n=== SEARCH: {pattern} ===")
    for f in files:
        p = os.path.join(scripts_dir, f)
        with open(p, 'r', encoding='utf-8') as fh:
            lines = fh.readlines()
        for i, line in enumerate(lines):
            if re.search(pattern, line):
                print(f"{f}:{i+1} -> {line.strip()[:140]}")

search_term(r"go\(['\"]birthday['\"]")
search_term(r"go\(['\"]hr['\"]")
search_term(r"go\(['\"]ticket-lookup['\"]")
search_term(r"go\(['\"]sla-report['\"]")
search_term(r"href=['\"]#(?:birthday|hr|ticket-lookup|sla-report)")
search_term(r"data-action=['\"](?:open-)?(?:birthday|ticket-lookup|sla-report)")
