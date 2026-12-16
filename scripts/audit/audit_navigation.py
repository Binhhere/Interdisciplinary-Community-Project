import os, re

scripts_dir = r'apps/portal/src/scripts'
files = sorted(os.listdir(scripts_dir))

print("=== 1. TABS & VIEWS IN SCRIPTS ===")
for f in files:
    p = os.path.join(scripts_dir, f)
    with open(p, 'r', encoding='utf-8') as fh:
        content = fh.read()
    renders = re.findall(r'function\s+(render\w+)', content)
    tabs = re.findall(r'state\.tab\s*===\s*[\'"](\w+)[\'"]', content)
    subtabs = re.findall(r'state\.subtab\s*===\s*[\'"](\w+)[\'"]', content)
    actions = re.findall(r'data-action=[\'"]([^\'"]+)[\'"]', content)
    navs = re.findall(r'data-tab=[\'"]([^\'"]+)[\'"]', content)
    
    if renders or tabs or subtabs or navs:
        print(f"\n[{f}]")
        if renders:
            print(f"  Renders ({len(renders)}): {', '.join(renders[:8])}")
        if tabs:
            print(f"  Checked tabs: {set(tabs)}")
        if subtabs:
            print(f"  Checked subtabs: {set(subtabs)}")
        if navs:
            print(f"  data-tab links: {set(navs)}")

print("\n=== 2. SEARCH FOR SPECIFIC KEYWORDS ===")
keywords = ['calendar', 'lịch', 'birthday', 'sinh nhật', 'kudos', 'gắn kết', 'thư viện', 'library', 'policy', 'chính sách', 'survey', 'khảo sát']
for kw in keywords:
    matches = []
    for f in files:
        p = os.path.join(scripts_dir, f)
        with open(p, 'r', encoding='utf-8') as fh:
            content = fh.read()
        found = [m.start() for m in re.finditer(kw, content, re.IGNORECASE)]
        if found:
            matches.append((f, len(found)))
    print(f"Keyword '{kw}': found in {matches}")
