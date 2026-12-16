import os
import re

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC_DIR = os.path.join(BASE_DIR, "apps", "portal", "src")
OUTPUT_HTML = os.path.join(BASE_DIR, "apps", "portal", "index.demo.html")

print("==================================================")
print("  AGENTS.md Compliance & Forbidden Terms Audit   ")
print("==================================================")

# Forbidden terms from AGENTS.md
# Note: we check user-visible text (strings, markup, comments)
FORBIDDEN_USER_FACING = [
    (r"\bcông nhân\b", "công nhân (Must use 'Kỹ sư / Kỹ sư vận hành')"),
    (r"\bworker\b", "worker (Must use 'Engineer')"),
    (r"\boperator\b", "operator (Must use 'Engineer')"),
    (r"\blabour\b", "labour"),
    (r"\bca làm\b", "ca làm"),
    (r"\bca kíp\b", "ca kíp"),
    (r"\bca trực\b", "ca trực"),
    (r"\bđổi ca\b", "đổi ca"),
    (r"\btrưởng ca\b", "trưởng ca"),
    (r"\bgiao ca\b", "giao ca"),
    (r"\brotating shift\b", "rotating shift"),
]

violations = []

def audit_file(filepath):
    rel = os.path.relpath(filepath, BASE_DIR)
    with open(filepath, "r", encoding="utf-8") as f:
        lines = f.readlines()
    for idx, line in enumerate(lines):
        line_num = idx + 1
        # Skip technical code variable declarations if any (e.g. shifts object key in internal config if legacy, but check text)
        for pattern, label in FORBIDDEN_USER_FACING:
            if re.search(pattern, line, re.IGNORECASE):
                violations.append((rel, line_num, label, line.strip()))

# Check all source files
for root, dirs, files in os.walk(SRC_DIR):
    for f in files:
        if f.endswith(('.js', '.html', '.css')):
            audit_file(os.path.join(root, f))

if violations:
    print(f"FOUND {len(violations)} VIOLATIONS:")
    for rel, line_num, label, text in violations:
        print(f"  [{rel}:{line_num}] {label} -> {text[:100]}")
else:
    print("✓ ZERO forbidden terms found in src/ files! 100% compliant with AGENTS.md.")

print("==================================================")
