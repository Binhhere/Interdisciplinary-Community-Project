import os, re

scripts_dir = r'apps/portal/src/scripts'
files = sorted(os.listdir(scripts_dir))

def search_in_files(pattern):
    print(f"\n=== SEARCH: {pattern} ===")
    for f in files:
        p = os.path.join(scripts_dir, f)
        with open(p, 'r', encoding='utf-8') as fh:
            lines = fh.readlines()
        for i, line in enumerate(lines):
            if re.search(pattern, line):
                print(f"{f}:{i+1} -> {line.strip()[:140]}")

search_in_files(r"case\s*['\"]search['\"]")
search_in_files(r"openSearch")
search_in_files(r"renderSearch")
search_in_files(r"command-palette|cmdk")
search_in_files(r"toast\(")
search_in_files(r"skeleton")
