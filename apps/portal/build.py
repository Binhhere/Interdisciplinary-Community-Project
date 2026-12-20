#!/usr/bin/env python3
"""
BUILD SCRIPT: iLD Together Modular Interactive Prototype
Compiles modular styles and scripts into a single standalone HTML file.
"""

import json
import os
from pathlib import Path
import shutil
import stat
import tempfile
import time

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(os.path.dirname(BASE_DIR))
SRC_DIR = os.path.join(BASE_DIR, "src")
TEMPLATE_PATH = os.path.join(SRC_DIR, "template.html")
OUTPUT_PATH = os.path.join(BASE_DIR, "index.demo.html")

def write_html_atomically(path, html):
    """Publish complete HTML to the local server, even during a rebuild."""
    fd, temporary = tempfile.mkstemp(prefix=".portal-build-", suffix=".tmp", dir=os.path.dirname(path))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as output:
            output.write(html)
        if os.name != "nt":
            try:
                mode = stat.S_IMODE(os.stat(path).st_mode)
            except FileNotFoundError:
                mode = 0o644
            os.chmod(temporary, mode)
        for attempt in range(20):
            try:
                os.replace(temporary, path)
                break
            except PermissionError:
                # On Windows the local static server may still be reading the file.
                # Leave the old complete document available while waiting for release.
                if os.name != "nt" or attempt == 19:
                    raise
                time.sleep(0.1)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def distribution_path(repo_root):
    """Return only the actual repository output folder, never a redirected target."""
    root = os.path.realpath(repo_root)
    expected = os.path.join(root, "dist_netlify")
    resolved = os.path.realpath(expected)
    if os.path.normcase(resolved) != os.path.normcase(expected):
        raise ValueError("Refusing to rebuild a redirected dist_netlify directory.")
    return expected


def ordered_sources(src_dir):
    """Keep JS dependency order and the CSS cascade explicit when files move."""
    src_dir = Path(src_dir).resolve()
    manifest = json.loads((src_dir / "load-order.json").read_text(encoding="utf-8"))
    if not isinstance(manifest, dict) or set(manifest) != {"css", "js"}:
        raise ValueError("Load order must contain css and js lists.")

    resolved = {}
    for kind, folder in (("css", "styles"), ("js", "scripts")):
        entries = manifest[kind]
        if not isinstance(entries, list) or not entries or any(not isinstance(x, str) for x in entries):
            raise ValueError(f"Load order {kind} must be a non-empty list of paths.")
        if len(set(entries)) != len(entries):
            raise ValueError(f"Duplicate paths in {kind} load order.")

        root = src_dir / folder
        actual = {p.relative_to(root).as_posix(): p for p in root.rglob(f"*.{kind}") if p.is_file()}
        missing = set(entries) - actual.keys()
        unlisted = actual.keys() - set(entries)
        if missing or unlisted:
            raise ValueError(f"Invalid {kind} load order: missing={sorted(missing)}, unlisted={sorted(unlisted)}.")

        paths = [actual[name] for name in entries]
        for path in paths:
            try:
                path.resolve().relative_to(src_dir)
            except ValueError as error:
                raise ValueError(f"A {kind} source redirects outside the portal source tree.") from error
        if len({path.name.casefold() for path in paths}) != len(paths):
            raise ValueError(f"Duplicate generated source labels in {kind} load order.")
        resolved[kind] = paths
    return resolved


def build():
    print("==================================================")
    print("  iLD Together - Modular Prototype Build System   ")
    print("==================================================")
    
    # 1. Read template
    with open(TEMPLATE_PATH, "r", encoding="utf-8") as f:
        template = f.read()
        
    sources = ordered_sources(SRC_DIR)

    # 2. Preserve the declared CSS cascade.
    css_files = sources["css"]
    css_parts = []
    total_css_bytes = 0
    for p in css_files:
        with open(p, "r", encoding="utf-8") as f:
            content = f.read()
            total_css_bytes += len(content)
            css_parts.append(f"/* === STYLESHEET: {p.name} === */\n" + content)
    combined_css = "\n\n".join(css_parts)
    print(f"[OK] Combined {len(css_files)} CSS stylesheets ({total_css_bytes:,} bytes)")
    
    # 3. Preserve JS dependency and startup order.
    js_files = sources["js"]
    js_parts = []
    total_js_bytes = 0
    for p in js_files:
        with open(p, "r", encoding="utf-8") as f:
            content = f.read()
            total_js_bytes += len(content)
            js_parts.append(f"// === MODULE: {p.name} ===\n" + content)
    combined_js = "\n\n".join(js_parts)
    print(f"[OK] Combined {len(js_files)} JS modules ({total_js_bytes:,} bytes)")
    
    # 4. Inject
    styles_marker = "/* <!-- INJECT_STYLES --> */"
    scripts_marker = "/* <!-- INJECT_SCRIPTS --> */"
    if template.count(styles_marker) != 1 or template.count(scripts_marker) != 1:
        raise ValueError("Expected one styles marker and one scripts marker in the portal template.")
    result = template.replace(styles_marker, combined_css, 1)
    result = result.replace(scripts_marker, combined_js, 1)
    
    # 5. Output
    write_html_atomically(OUTPUT_PATH, result)
    print(f"[OK] Standalone output: {OUTPUT_PATH} ({len(result):,} bytes)")

    index_output_path = os.path.join(BASE_DIR, "index.html")
    write_html_atomically(index_output_path, result)
    print(f"[OK] Local server entry: {index_output_path}")

    # 6. Ensure brand wallpaper assets are synchronized to portal folder
    assets_dir = os.path.join(REPO_ROOT, "assets", "brand")
    if os.path.exists(assets_dir):
        image_files = ["ild.png", "version-white.png", "version-yellow.png"]
        for img in image_files:
            src_img = os.path.join(assets_dir, img)
            if os.path.exists(src_img):
                shutil.copy2(src_img, os.path.join(BASE_DIR, img))
        print("[OK] Synchronized 3 wallpaper assets to apps/portal")

    # 7. Create production distribution bundle for Netlify (dist_netlify)
    src_cards = os.path.join(BASE_DIR, "cards")
    src_editor = os.path.join(BASE_DIR, "editor")
    dist_netlify = distribution_path(REPO_ROOT)
    if os.path.exists(dist_netlify):
        shutil.rmtree(dist_netlify)
    os.makedirs(dist_netlify, exist_ok=True)

    # Copy root files
    shutil.copyfile(OUTPUT_PATH, os.path.join(dist_netlify, "index.html"))
    shutil.copyfile(OUTPUT_PATH, os.path.join(dist_netlify, "index.demo.html"))
    
    # Mirror ild-code path for backwards compatibility
    dist_ild_code = os.path.join(dist_netlify, "ild-code")
    os.makedirs(dist_ild_code, exist_ok=True)
    shutil.copyfile(OUTPUT_PATH, os.path.join(dist_ild_code, "index.demo.html"))

    # Copy cards and editor to both root and ild-code/ within dist_netlify
    if os.path.exists(src_cards):
        shutil.copytree(src_cards, os.path.join(dist_netlify, "cards"))
        shutil.copytree(src_cards, os.path.join(dist_ild_code, "cards"))

    if os.path.exists(src_editor):
        shutil.copytree(src_editor, os.path.join(dist_netlify, "editor"))
        shutil.copytree(src_editor, os.path.join(dist_ild_code, "editor"))

    # Fonts are referenced relatively by both entry-point variants.
    src_fonts = os.path.join(BASE_DIR, "fonts")
    for target in (dist_netlify, dist_ild_code):
        shutil.copytree(src_fonts, os.path.join(target, "fonts"))

    # Copy images to dist_netlify
    for img in ["ild.png", "version-white.png", "version-yellow.png"]:
        src_img = os.path.join(BASE_DIR, img)
        if os.path.exists(src_img):
            shutil.copy2(src_img, os.path.join(dist_netlify, img))
            shutil.copy2(src_img, os.path.join(dist_ild_code, img))

    # Netlify redirects file
    with open(os.path.join(dist_netlify, "_redirects"), "w", encoding="utf-8") as rf:
        rf.write("/ild-code/index.demo.html /index.html 200\n")

    print(f"[OK] Built complete Netlify production bundle: {dist_netlify}")

    # 9. Asset Validation Audit
    required_assets = [
        os.path.join(dist_netlify, "index.html"),
        os.path.join(dist_netlify, "editor", "index.html"),
        os.path.join(dist_netlify, "editor", "templates", "HP_1.png"),
        os.path.join(dist_netlify, "editor", "templates", "HP_3_1.png"),
        os.path.join(dist_netlify, "editor", "templates", "HP_3_2.png"),
        os.path.join(dist_netlify, "editor", "templates", "TY_1.png"),
        os.path.join(dist_netlify, "editor", "templates", "TY_2.png"),
        os.path.join(dist_netlify, "editor", "templates", "TY_3_1.png"),
        os.path.join(dist_netlify, "editor", "templates", "TY_3_2.png"),
        os.path.join(dist_netlify, "editor", "templates", "TY_4.png"),
        os.path.join(dist_netlify, "editor", "templates", "HP_4.png"),
        os.path.join(dist_netlify, "cards", "kudos_fast.html"),
        os.path.join(dist_netlify, "cards", "zodiac_birthday.html"),
        os.path.join(dist_netlify, "cards", "cartoon_birthday.html"),
        os.path.join(dist_netlify, "cards", "cartoon_thankyou.html"),
        os.path.join(dist_netlify, "ild.png"),
        os.path.join(dist_netlify, "version-white.png"),
        os.path.join(dist_netlify, "version-yellow.png"),
    ]
    required_assets.extend(
        os.path.join(target, "fonts", filename)
        for target in (dist_netlify, dist_ild_code)
        for filename in os.listdir(src_fonts)
    )
    missing = [p for p in required_assets if not os.path.exists(p) or os.path.getsize(p) == 0]
    if missing:
        raise RuntimeError(f"Audit FAILED! Missing or empty assets:\n" + "\n".join(missing))
    print(f"[OK] All {len(required_assets)} critical assets verified (Canva, 9 PNG templates, 4 Cards, Wallpapers, Fonts)")
        
    print("==================================================")
    print("Build SUCCESS! 100% standalone, ready to run.")
    print("==================================================")

if __name__ == "__main__":
    build()
