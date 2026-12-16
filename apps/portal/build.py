#!/usr/bin/env python3
"""
BUILD SCRIPT: iLD Together Modular Interactive Prototype
Compiles modular styles and scripts into a single standalone HTML file.
"""

import os
import shutil

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(os.path.dirname(BASE_DIR))
SRC_DIR = os.path.join(BASE_DIR, "src")
STYLES_DIR = os.path.join(SRC_DIR, "styles")
SCRIPTS_DIR = os.path.join(SRC_DIR, "scripts")
TEMPLATE_PATH = os.path.join(SRC_DIR, "template.html")
OUTPUT_PATH = os.path.join(BASE_DIR, "index.demo.html")

def build():
    print("==================================================")
    print("  iLD Together — Modular Prototype Build System   ")
    print("==================================================")
    
    # 1. Read template
    with open(TEMPLATE_PATH, "r", encoding="utf-8") as f:
        template = f.read()
        
    # 2. Combine CSS in sorted order
    css_files = sorted([f for f in os.listdir(STYLES_DIR) if f.endswith(".css")])
    css_parts = []
    total_css_bytes = 0
    for fname in css_files:
        p = os.path.join(STYLES_DIR, fname)
        with open(p, "r", encoding="utf-8") as f:
            content = f.read()
            total_css_bytes += len(content)
            css_parts.append(f"/* === STYLESHEET: {fname} === */\n" + content)
    combined_css = "\n\n".join(css_parts)
    print(f"✓ Combined {len(css_files)} CSS stylesheets ({total_css_bytes:,} bytes)")
    
    # 3. Combine JS in sorted order
    js_files = sorted([f for f in os.listdir(SCRIPTS_DIR) if f.endswith(".js")])
    js_parts = []
    total_js_bytes = 0
    for fname in js_files:
        p = os.path.join(SCRIPTS_DIR, fname)
        with open(p, "r", encoding="utf-8") as f:
            content = f.read()
            total_js_bytes += len(content)
            js_parts.append(f"// === MODULE: {fname} ===\n" + content)
    combined_js = "\n\n".join(js_parts)
    print(f"✓ Combined {len(js_files)} JS modules ({total_js_bytes:,} bytes)")
    
    # 4. Inject
    result = template.replace("/* <!-- INJECT_STYLES --> */", combined_css)
    result = result.replace("/* <!-- INJECT_SCRIPTS --> */", combined_js)
    
    # 5. Output
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        f.write(result)
    print(f"✓ Standalone output: {OUTPUT_PATH} ({len(result):,} bytes)")

    index_output_path = os.path.join(BASE_DIR, "index.html")
    shutil.copyfile(OUTPUT_PATH, index_output_path)
    print(f"✓ Local server entry: {index_output_path}")

    # 6. Ensure brand wallpaper assets are synchronized to portal folder
    assets_dir = os.path.join(REPO_ROOT, "assets", "brand")
    if os.path.exists(assets_dir):
        image_files = ["ild.png", "version-white.png", "version-yellow.png"]
        for img in image_files:
            src_img = os.path.join(assets_dir, img)
            if os.path.exists(src_img):
                shutil.copy2(src_img, os.path.join(BASE_DIR, img))
        print("✓ Synchronized 3 wallpaper assets to apps/portal")

    # 7. Create production distribution bundle for Netlify (dist_netlify)
    src_cards = os.path.join(BASE_DIR, "cards")
    src_editor = os.path.join(BASE_DIR, "editor")
    dist_netlify = os.path.join(REPO_ROOT, "dist_netlify")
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

    # Copy images to dist_netlify
    for img in ["ild.png", "version-white.png", "version-yellow.png"]:
        src_img = os.path.join(BASE_DIR, img)
        if os.path.exists(src_img):
            shutil.copy2(src_img, os.path.join(dist_netlify, img))
            shutil.copy2(src_img, os.path.join(dist_ild_code, img))

    # Netlify redirects file
    with open(os.path.join(dist_netlify, "_redirects"), "w", encoding="utf-8") as rf:
        rf.write("/ild-code/index.demo.html /index.html 200\n")

    print(f"✓ Built complete Netlify production bundle: {dist_netlify}")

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
    missing = [p for p in required_assets if not os.path.exists(p) or os.path.getsize(p) == 0]
    if missing:
        raise RuntimeError(f"Audit FAILED! Missing or empty assets:\n" + "\n".join(missing))
    print(f"✓ All {len(required_assets)} critical assets verified (Canva, 9 PNG templates, 4 Cards, Wallpapers)")
        
    print("==================================================")
    print("Build SUCCESS! 100% standalone, ready to run.")
    print("==================================================")

if __name__ == "__main__":
    build()
