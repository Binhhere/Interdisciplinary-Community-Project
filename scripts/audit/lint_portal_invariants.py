"""Static invariant linter for iLD Together Portal (Wave 0+ quality gate).

Exits with code 1 on ANY violation:
1. Forbidden terms from AGENTS.md across apps/portal/src/ and apps/portal/server/
   (plus apps/portal/server.mjs), and 'kiosk' inside user-visible string literals
   of NEW *.ui.js files.
2. Filename boundary rule: NO *.server.mjs file may appear in apps/portal/src/
   or apps/portal/src/load-order.json.
3. *.ui.js invariants under apps/portal/src/scripts/:
   - Ban setTimeout(, setInterval(, requestAnimationFrame(
   - Ban setModal( containing <form
   - Ban localStorage access for auditLogs / pendingApprovals / hrLiveSessions
4. New CSS files (21_it_console.css, 22_crema_shopee_hr.css, 23_cc_bcc.css)
   checked against <select> Rule 11 (ban padding: 0 with fixed height:, and
   ban appearance: none combined with background-image: on select).
"""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PORTAL_DIR = ROOT / "apps" / "portal"
SRC_DIR = PORTAL_DIR / "src"
SERVER_DIR = PORTAL_DIR / "server"
SERVER_ENTRY = PORTAL_DIR / "server.mjs"
LOAD_ORDER_PATH = SRC_DIR / "load-order.json"
SCRIPTS_DIR = SRC_DIR / "scripts"
STYLES_DIR = SRC_DIR / "styles"

FORBIDDEN_TERMS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bcông nhân\b", re.IGNORECASE), "công nhân (use 'Kỹ sư / Kỹ sư vận hành')"),
    (re.compile(r"\bworker\b", re.IGNORECASE), "worker (use 'Engineer')"),
    (re.compile(r"\boperator\b", re.IGNORECASE), "operator (use 'Engineer')"),
    (re.compile(r"\blabour\b", re.IGNORECASE), "labour"),
    (re.compile(r"\bca làm\b", re.IGNORECASE), "ca làm"),
    (re.compile(r"\bca kíp\b", re.IGNORECASE), "ca kíp"),
    (re.compile(r"\bca trực\b", re.IGNORECASE), "ca trực"),
    (re.compile(r"\bđổi ca\b", re.IGNORECASE), "đổi ca"),
    (re.compile(r"\btrưởng ca\b", re.IGNORECASE), "trưởng ca"),
    (re.compile(r"\bgiao ca\b", re.IGNORECASE), "giao ca"),
    (re.compile(r"\brotating shift\b", re.IGNORECASE), "rotating shift"),
    (re.compile(r"\bmã băm\b", re.IGNORECASE), "mã băm (use 'Mã tra cứu yêu cầu')"),
]

KIOSK_PATTERN = re.compile(r"\bkiosk\b", re.IGNORECASE)
FORBIDDEN_TIMERS_RE = re.compile(r"\b(setTimeout|setInterval|requestAnimationFrame)\s*\(")
SET_MODAL_RE = re.compile(r"\bsetModal\s*\(")
FORM_TAG_RE = re.compile(r"<\s*form\b", re.IGNORECASE)
SENSITIVE_STORAGE_KEY_RE = re.compile(
    r"(auditLogs|pendingApprovals|hrLiveSessions|audit[_-]logs|pending[_-]approvals|hr[_-]live[_-]sessions)",
    re.IGNORECASE,
)
LOCAL_STORAGE_RE = re.compile(r"\blocalStorage\b")
STORED_HELPER_RE = re.compile(r"\b(?:readStored|writeStored)\s*\(")

NEW_CSS_FILES = (
    "21_it_console.css",
    "22_crema_shopee_hr.css",
    "23_cc_bcc.css",
)

SELECT_ELEMENT_RE = re.compile(r"(?<![.#\w-])select(?![\w-])", re.IGNORECASE)


def rel_path(path: Path) -> str:
    return os.path.relpath(path, ROOT).replace("\\", "/")


def scan_js(source: str) -> tuple[str, list[tuple[int, str]]]:
    """Strip JS comments (preserving line numbers) and extract string literal chunks.

    For template literals, only static text segments outside `${...}` are collected
    as string chunks, while strings inside `${...}` expressions are recursively
    collected as normal string literals.
    """
    n = len(source)
    i = 0
    line = 1
    code_chars: list[str] = []
    literals: list[tuple[int, str]] = []
    # Stack tracks template literal `${...}` nesting depth: each item is brace depth
    # inside an active template interpolation.
    tpl_expr_brace_stack: list[int] = []
    prev_sig = ""  # Last non-whitespace character for regex heuristic

    regex_preceders = set("=(:,[!&|?{};~^+-*%<>")

    def read_template_chunk() -> None:
        nonlocal i, line
        chunk_start_line = line
        buf: list[str] = []
        while i < n:
            ch = source[i]
            if ch == "\\":
                code_chars.append(ch)
                if i + 1 < n:
                    nxt = source[i + 1]
                    code_chars.append(nxt)
                    buf.append(ch + nxt)
                    if nxt == "\n":
                        line += 1
                    i += 2
                else:
                    i += 1
                continue
            if ch == "`":
                code_chars.append(ch)
                i += 1
                if buf:
                    literals.append((chunk_start_line, "".join(buf)))
                return
            if ch == "$" and i + 1 < n and source[i + 1] == "{":
                code_chars.append("${")
                i += 2
                if buf:
                    literals.append((chunk_start_line, "".join(buf)))
                tpl_expr_brace_stack.append(1)
                return
            if ch == "\n":
                line += 1
            code_chars.append(ch)
            buf.append(ch)
            i += 1
        if buf:
            literals.append((chunk_start_line, "".join(buf)))

    while i < n:
        ch = source[i]
        nxt = source[i + 1] if i + 1 < n else ""

        # Single-line comment
        if ch == "/" and nxt == "/":
            i += 2
            code_chars.append("  ")
            while i < n and source[i] != "\n":
                code_chars.append(" ")
                i += 1
            continue

        # Multi-line comment
        if ch == "/" and nxt == "*":
            i += 2
            code_chars.append("  ")
            while i < n:
                if source[i] == "*" and i + 1 < n and source[i + 1] == "/":
                    code_chars.append("  ")
                    i += 2
                    break
                if source[i] == "\n":
                    code_chars.append("\n")
                    line += 1
                else:
                    code_chars.append(" ")
                i += 1
            continue

        # Single or double quoted string
        if ch in ("'", '"'):
            quote = ch
            start_line = line
            code_chars.append(ch)
            i += 1
            buf: list[str] = []
            while i < n:
                c = source[i]
                if c == "\\":
                    code_chars.append(c)
                    if i + 1 < n:
                        code_chars.append(source[i + 1])
                        buf.append(c + source[i + 1])
                        if source[i + 1] == "\n":
                            line += 1
                        i += 2
                    else:
                        i += 1
                    continue
                if c == quote:
                    code_chars.append(c)
                    i += 1
                    break
                if c == "\n":
                    line += 1
                code_chars.append(c)
                buf.append(c)
                i += 1
            literals.append((start_line, "".join(buf)))
            prev_sig = quote
            continue

        # Template literal start
        if ch == "`":
            code_chars.append(ch)
            i += 1
            read_template_chunk()
            prev_sig = "`"
            continue

        # Regex literal heuristic (avoid mistaking quotes inside /regex/ as strings)
        if ch == "/" and (not prev_sig or prev_sig in regex_preceders):
            j = i + 1
            in_class = False
            found_end = False
            while j < n and source[j] != "\n":
                rc = source[j]
                if rc == "\\":
                    j += 2
                    continue
                if rc == "[":
                    in_class = True
                elif rc == "]":
                    in_class = False
                elif rc == "/" and not in_class:
                    found_end = True
                    j += 1
                    while j < n and source[j].isalpha():
                        j += 1
                    break
                j += 1
            if found_end:
                code_chars.append(source[i:j])
                i = j
                prev_sig = "/"
                continue

        # Brace tracking for `${ ... }` inside template literals
        if tpl_expr_brace_stack:
            if ch == "{":
                tpl_expr_brace_stack[-1] += 1
            elif ch == "}":
                tpl_expr_brace_stack[-1] -= 1
                if tpl_expr_brace_stack[-1] == 0:
                    tpl_expr_brace_stack.pop()
                    code_chars.append("}")
                    i += 1
                    read_template_chunk()
                    prev_sig = "`"
                    continue

        if ch == "\n":
            line += 1
        elif not ch.isspace():
            prev_sig = ch
        code_chars.append(ch)
        i += 1

    return "".join(code_chars), literals


def extract_balanced_parens(code: str, open_paren_idx: int) -> str:
    """Return substring inside matching '(' ... ')' starting at open_paren_idx."""
    n = len(code)
    depth = 0
    i = open_paren_idx
    in_quote: str | None = None
    while i < n:
        ch = code[i]
        if in_quote:
            if ch == "\\":
                i += 2
                continue
            if ch == in_quote:
                in_quote = None
            i += 1
            continue
        if ch in ("'", '"', "`"):
            in_quote = ch
            i += 1
            continue
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth == 0:
                return code[open_paren_idx + 1 : i]
        i += 1
    return code[open_paren_idx + 1 :]


def line_number_at(text: str, offset: int) -> int:
    return text.count("\n", 0, offset) + 1


def check_forbidden_terms(violations: list[str]) -> None:
    targets: list[Path] = []
    if SRC_DIR.is_dir():
        for path in sorted(SRC_DIR.rglob("*")):
            if path.is_file() and path.suffix.lower() in {".js", ".mjs", ".html", ".css", ".json"}:
                targets.append(path)
    if SERVER_DIR.is_dir():
        for path in sorted(SERVER_DIR.rglob("*")):
            if path.is_file() and path.suffix.lower() in {".js", ".mjs", ".json"}:
                targets.append(path)
    if SERVER_ENTRY.is_file():
        targets.append(SERVER_ENTRY)

    for path in targets:
        rel = rel_path(path)
        text = path.read_text(encoding="utf-8", errors="replace")
        for lineno, line in enumerate(text.splitlines(), 1):
            for pattern, label in FORBIDDEN_TERMS:
                if pattern.search(line):
                    violations.append(
                        f"[{rel}:{lineno}] [FORBIDDEN_TERM] '{label}' -> {line.strip()[:120]}"
                    )


def check_server_boundary(violations: list[str]) -> None:
    if SRC_DIR.is_dir():
        for path in sorted(SRC_DIR.rglob("*")):
            if path.is_file() and path.name.lower().endswith(".server.mjs"):
                violations.append(
                    f"[{rel_path(path)}] [BOUNDARY] *.server.mjs file must never live inside apps/portal/src/"
                )

    if not LOAD_ORDER_PATH.is_file():
        violations.append(
            f"[{rel_path(LOAD_ORDER_PATH)}] [BOUNDARY] Missing apps/portal/src/load-order.json"
        )
        return

    try:
        data = json.loads(LOAD_ORDER_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        violations.append(f"[{rel_path(LOAD_ORDER_PATH)}] [BOUNDARY] Invalid JSON: {exc}")
        return

    entries: list[str] = []
    if isinstance(data, dict):
        for val in data.values():
            if isinstance(val, list):
                entries.extend(str(item) for item in val)
    elif isinstance(data, list):
        entries.extend(str(item) for item in data)

    for entry in entries:
        norm = entry.replace("\\", "/").lower()
        if ".server.mjs" in norm or norm.startswith("../server") or "/server/" in norm:
            violations.append(
                f"[{rel_path(LOAD_ORDER_PATH)}] [BOUNDARY] Server module entry forbidden in load-order.json: {entry}"
            )


def check_ui_js_invariants(violations: list[str]) -> int:
    if not SCRIPTS_DIR.is_dir():
        return 0
    ui_files = sorted(SCRIPTS_DIR.rglob("*.ui.js"))
    for path in ui_files:
        rel = rel_path(path)
        raw = path.read_text(encoding="utf-8", errors="replace")
        code, literals = scan_js(raw)

        # 1. Ban 'kiosk' in user-visible string literals inside NEW *.ui.js files
        for lineno, literal in literals:
            if KIOSK_PATTERN.search(literal):
                violations.append(
                    f"[{rel}:{lineno}] [UI_KIOSK_STRING] Forbidden word 'kiosk' in string literal -> {literal[:100]!r}"
                )

        # 2. Ban setTimeout / setInterval / requestAnimationFrame
        for match in FORBIDDEN_TIMERS_RE.finditer(code):
            lineno = line_number_at(code, match.start())
            violations.append(
                f"[{rel}:{lineno}] [UI_TIMER_BAN] Forbidden call '{match.group(1)}(' in *.ui.js"
            )

        # 3. Ban setModal( with <form
        for match in SET_MODAL_RE.finditer(code):
            open_idx = match.end() - 1
            args_text = extract_balanced_parens(code, open_idx)
            if FORM_TAG_RE.search(args_text):
                lineno = line_number_at(code, match.start())
                violations.append(
                    f"[{rel}:{lineno}] [UI_MODAL_FORM_BAN] setModal(...) must not contain a <form> element"
                )

        # 4. Ban localStorage access for auditLogs / pendingApprovals / hrLiveSessions
        lines = code.splitlines()
        for match in LOCAL_STORAGE_RE.finditer(code):
            lineno = line_number_at(code, match.start())
            # Inspect the statement snippet around localStorage (up to ';' or newline,
            # plus balanced parens if it's a method call like localStorage.setItem(...)).
            tail = code[match.start() :]
            paren_m = re.match(r"localStorage\s*(?:\.\s*\w+\s*\(|\[\s*)", tail)
            if paren_m and tail[paren_m.end() - 1] == "(":
                scope = extract_balanced_parens(tail, paren_m.end() - 1)
            else:
                stmt_end = tail.find(";")
                scope = tail[:stmt_end] if stmt_end != -1 else lines[lineno - 1]
            if SENSITIVE_STORAGE_KEY_RE.search(scope) or SENSITIVE_STORAGE_KEY_RE.search(lines[lineno - 1]):
                violations.append(
                    f"[{rel}:{lineno}] [UI_STORAGE_BAN] localStorage access to sensitive data "
                    f"(auditLogs/pendingApprovals/hrLiveSessions) is forbidden"
                )

        for match in STORED_HELPER_RE.finditer(code):
            open_idx = match.end() - 1
            args_text = extract_balanced_parens(code, open_idx)
            if SENSITIVE_STORAGE_KEY_RE.search(args_text):
                lineno = line_number_at(code, match.start())
                violations.append(
                    f"[{rel}:{lineno}] [UI_STORAGE_BAN] Storage helper access to sensitive data "
                    f"(auditLogs/pendingApprovals/hrLiveSessions) is forbidden"
                )
    return len(ui_files)


def strip_css_comments(css: str) -> str:
    def repl(match: re.Match[str]) -> str:
        return "".join("\n" if c == "\n" else " " for c in match.group(0))

    return re.sub(r"/\*[\s\S]*?\*/", repl, css)


def iter_css_rules(css: str, base_offset: int = 0) -> list[tuple[str, str, int]]:
    """Parse CSS into leaf (selector, declarations, start_offset) tuples, recursing into @-rules."""
    rules: list[tuple[str, str, int]] = []
    n = len(css)
    i = 0
    while i < n:
        while i < n and css[i].isspace():
            i += 1
        if i >= n:
            break
        start = i
        # Find next '{' or ';' (top-level statement like @import)
        in_quote: str | None = None
        while i < n:
            ch = css[i]
            if in_quote:
                if ch == "\\":
                    i += 2
                    continue
                if ch == in_quote:
                    in_quote = None
                i += 1
                continue
            if ch in ("'", '"'):
                in_quote = ch
                i += 1
                continue
            if ch in ("{", ";"):
                break
            i += 1
        if i >= n:
            break
        if css[i] == ";":
            i += 1
            continue

        prelude = css[start:i].strip()
        # Extract balanced '{ ... }'
        depth = 0
        body_start = i + 1
        in_quote = None
        while i < n:
            ch = css[i]
            if in_quote:
                if ch == "\\":
                    i += 2
                    continue
                if ch == in_quote:
                    in_quote = None
                i += 1
                continue
            if ch in ("'", '"'):
                in_quote = ch
                i += 1
                continue
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    body = css[body_start:i]
                    i += 1
                    break
            i += 1
        else:
            body = css[body_start:]

        lower_prelude = prelude.lower()
        if lower_prelude.startswith(("@media", "@supports", "@layer", "@container", "@document")):
            rules.extend(iter_css_rules(body, base_offset + body_start))
        elif not lower_prelude.startswith("@"):
            rules.append((prelude, body, base_offset + start))
    return rules


def selector_targets_select(selector_group: str) -> bool:
    for raw_sel in selector_group.split(","):
        sel = raw_sel.strip()
        if not sel:
            continue
        # Ignore styling that targets only the picker popup or option children, not the <select> box
        if "::picker" in sel.lower():
            continue
        # Split combinators to inspect the subject (rightmost compound selector)
        parts = re.split(r"[\s>+~]+", sel)
        subject = parts[-1] if parts else sel
        if SELECT_ELEMENT_RE.search(subject):
            return True
    return False


def parse_declarations(body: str) -> list[tuple[str, str]]:
    decls: list[tuple[str, str]] = []
    for chunk in body.split(";"):
        if ":" not in chunk:
            continue
        prop, val = chunk.split(":", 1)
        prop = prop.strip().lower()
        val = val.strip().lower()
        if prop and val:
            decls.append((prop, val))
    return decls


def check_css_select_rule_11(violations: list[str]) -> int:
    checked = 0
    for filename in NEW_CSS_FILES:
        path = STYLES_DIR / filename
        if not path.is_file():
            continue
        checked += 1
        rel = rel_path(path)
        raw = path.read_text(encoding="utf-8", errors="replace")
        clean = strip_css_comments(raw)
        rules = iter_css_rules(clean)

        file_select_appearance_none_line: int | None = None
        file_select_bg_image_line: int | None = None

        for selector, body, offset in rules:
            if not selector_targets_select(selector):
                continue
            lineno = line_number_at(clean, offset)
            decls = parse_declarations(body)

            has_zero_top_padding = False
            has_fixed_height = False
            has_appearance_none = False
            has_bg_image = False

            for prop, val in decls:
                val_clean = re.sub(r"\s*!important\s*$", "", val).strip()
                if prop == "padding":
                    first_tok = val_clean.split()[0] if val_clean.split() else ""
                    if re.fullmatch(r"0(?:px|rem|em|%)?", first_tok):
                        has_zero_top_padding = True
                elif prop in ("padding-top", "padding-block", "padding-block-start"):
                    first_tok = val_clean.split()[0] if val_clean.split() else ""
                    if re.fullmatch(r"0(?:px|rem|em|%)?", first_tok):
                        has_zero_top_padding = True
                elif prop == "height":
                    if val_clean not in ("auto", "initial", "unset", "inherit", "fit-content"):
                        has_fixed_height = True
                elif prop in ("appearance", "-webkit-appearance", "-moz-appearance"):
                    if val_clean == "none":
                        has_appearance_none = True
                elif prop == "background-image":
                    if val_clean != "none":
                        has_bg_image = True
                elif prop == "background":
                    if "url(" in val_clean:
                        has_bg_image = True

            if has_zero_top_padding and has_fixed_height:
                violations.append(
                    f"[{rel}:{lineno}] [CSS_SELECT_RULE11] Selector '{selector}' combines "
                    f"padding-top/padding: 0 with fixed height (use height: auto; min-height: 0; symmetric padding)"
                )
            if has_appearance_none and has_bg_image:
                violations.append(
                    f"[{rel}:{lineno}] [CSS_SELECT_RULE11] Selector '{selector}' combines "
                    f"appearance: none with custom background-image on <select>"
                )
            if has_appearance_none and file_select_appearance_none_line is None:
                file_select_appearance_none_line = lineno
            if has_bg_image and file_select_bg_image_line is None:
                file_select_bg_image_line = lineno

        # Also catch split rules in the same file combining appearance: none + background-image on select
        if (
            file_select_appearance_none_line is not None
            and file_select_bg_image_line is not None
            and file_select_appearance_none_line != file_select_bg_image_line
        ):
            violations.append(
                f"[{rel}:{file_select_bg_image_line}] [CSS_SELECT_RULE11] File combines "
                f"appearance: none (L{file_select_appearance_none_line}) and background-image "
                f"(L{file_select_bg_image_line}) across <select> rules"
            )
    return checked


def main() -> int:
    violations: list[str] = []
    check_forbidden_terms(violations)
    check_server_boundary(violations)
    ui_count = check_ui_js_invariants(violations)
    css_count = check_css_select_rule_11(violations)

    print("============================================================")
    print("  iLD Together Portal — Static Invariant Linter (Wave 0+)   ")
    print("============================================================")
    print(f"Checked *.ui.js modules: {ui_count} | Checked new CSS files: {css_count}/{len(NEW_CSS_FILES)}")

    if violations:
        print(f"FAIL: Found {len(violations)} invariant violation(s):")
        for item in violations:
            print(f"  - {item}")
        print("============================================================")
        return 1

    print("PASS: Zero invariant violations detected.")
    print("============================================================")
    return 0


if __name__ == "__main__":
    sys.exit(main())
