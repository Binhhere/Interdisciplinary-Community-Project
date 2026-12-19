# Shared News demo for the iLD pitch

This demo shows one workflow from start to finish: a manager configures a category, HR writes an article, a different reviewer approves it, and an employee sees and acknowledges it. Use fictional material only.

## Start locally (Windows)

From the repository root in PowerShell:

```powershell
python apps/portal/build.py
$env:NEWS_DEMO_SYNC = '1'
$env:PORT = '3180'
node apps/portal/server.mjs
```

Open `http://127.0.0.1:3180/?news-demo=1#news` in two separate browser profiles or browser contexts. Two tabs in one profile share the same login, so they are not a valid independence test. Use the same URL in both contexts and do not mix `localhost` and `127.0.0.1`.

1. Sign in as the HR Manager in one context. Open **News → Manage categories**, then add a category such as “Plant Safety”.
2. In the second context, sign in as HR staff. Open **Compose News**, select the new category, add a fictional article, and submit it for approval.
3. Back in the manager context, open **Pending**, open the new article, and approve it.
4. In the second context, sign out and sign in as a plant engineer. Open **Current**, filter by the new category, open the article, and acknowledge it.
5. Optionally rename or archive the category. Existing articles keep the same category identity; an archived category is no longer available for new articles.

## What this demonstrates

- New categories and articles are data, not added to the source code for each use.
- The shared demo uses one in-memory store across independent local browser sessions. Restarting the server resets it. The existing illustrative articles are not migrated.
- The shared demo binds to loopback, requires explicit opt-in, and does not run on Railway or in production mode. It demonstrates account roles and workflow, not production authentication, cross-device deployment, or durable storage. Do not enter employee data or confidential company material.
