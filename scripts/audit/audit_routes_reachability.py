import os, re

scripts_dir = r'apps/portal/src/scripts'
files = sorted(os.listdir(scripts_dir))

all_routes = [
    'home', 'tickets', 'recruitment', 'chatbot', 'news', 'recognition',
    'hr', 'birthday', 'job-new', 'job-detail',
    'ticket-new', 'application-new', 'news-compose', 'card-new', 'birthday-new', 'provision-new', 'recognition-report',
    'ticket', 'ticket-lookup', 'scan', 'application', 'news-article', 'doc', 'library', 'crema-admin', 'sla-report',
    'help', 'privacy', 'forgot', 'account', 'password', 'wish', 'more', 'settings', 'birthday-secret', 'plant-telemetry'
]

file_contents = {}
for f in files:
    with open(os.path.join(scripts_dir, f), 'r', encoding='utf-8') as fh:
        file_contents[f] = fh.read()

print("==================================================")
print("       ROUTE REACHABILITY AUDIT REPORT            ")
print("==================================================")

for r in all_routes:
    entries = []
    for fname, txt in file_contents.items():
        if fname in ['03_routes.js', '10_router.js']:
            continue
        pattern = rf'href=[\'"]#{r}(?:/[^\'"]*)?[\'"]|go\([\'"]{r}[\'"]|data-action=[\'"](?:open-)?{r}[\'"]|data-route=[\'"]{r}[\'"]'
        if re.search(pattern, txt):
            entries.append(fname)
                
    status = "OK" if entries else "ORPHANED / HIDDEN!"
    print(f"Route: {r:<20} | Status: {status:<20} | Found in: {entries}")
