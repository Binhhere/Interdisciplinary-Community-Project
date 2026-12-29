import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import { once } from "node:events";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const serverPath = fileURLToPath(new URL("../../apps/portal/server.mjs", import.meta.url));

async function startServer(t, overrides = {}) {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "ild-news-demo-"));
  const child = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      PORT: "0",
      NODE_ENV: "test",
      NEWS_DEMO_SYNC: "0",
      RAILWAY_ENVIRONMENT_ID: "",
      RAILWAY_PROJECT_ID: "",
      PORTAL_HR_PASSWORD: "",
      PORTAL_SESSION_SECRET: "local-test-only",
      PORTAL_DEMO_AUTH: "0",
      PORTAL_DATA_DIR: dataDir,
      CREMA_BACKEND_URL: "http://127.0.0.1:1",
      ...overrides,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    if (child.exitCode === null && !child.signalCode) {
      const closed = once(child, "exit");
      child.kill();
      await closed;
    }
    await fs.rm(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const address = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Test server did not start.")), 5000);
    child.once("error", (error) => { clearTimeout(timeout); reject(error); });
    child.once("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error("Test server exited: " + code));
    });
    let logs = "";
    child.stdout.on("data", (chunk) => {
      logs += chunk.toString();
      const match = logs.match(/http:\/\/(127\.0\.0\.1|0\.0\.0\.0):(\d+)/u);
      if (match) {
        clearTimeout(timeout);
        resolve({ host: match[1], base: "http://127.0.0.1:" + match[2] });
      }
    });
  });
  return address;
}

async function login(base, userId) {
  const res = await fetch(base + "/api/portal-auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  assert.equal(res.status, 200);
  return res.headers.get("set-cookie").split(";")[0];
}

async function snapshot(base, cookie) {
  const res = await fetch(base + "/api/news-demo", { headers: { cookie } });
  assert.equal(res.status, 200);
  return res.json();
}

async function action(base, cookie, data) {
  const res = await fetch(base + "/api/news-demo/actions", {
    method: "POST",
    headers: { "content-type": "application/json", origin: base, cookie },
    body: JSON.stringify(data),
  });
  const body = await res.json();
  assert.equal(res.status, 200, JSON.stringify(body));
  return body;
}

test("news demo routes are disabled unless opted in (and never in production)", async (t) => {
  for (const env of [{}, { NODE_ENV: "production", NEWS_DEMO_SYNC: "1" }, { RAILWAY_PROJECT_ID: "fake-platform-id", NEWS_DEMO_SYNC: "1" }]) {
    const { base } = await startServer(t, env);
    const res = await fetch(base + "/api/news-demo");
    assert.equal(res.status, 404);
    assert.equal((await res.json()).code, "not_found");
  }
});

test("loopback-only news demo shares published articles between independent signed demo roles", async (t) => {
  const { base, host } = await startServer(t, { NEWS_DEMO_SYNC: "1", PORTAL_DEMO_AUTH: "1" });
  assert.equal(host, "127.0.0.1");
  const manager = await login(base, "ILD-003");
  const writer = await login(base, "ILD-002");
  const reader = await login(base, "ILD-007");

  const initial = await snapshot(base, reader);
  assert.equal(initial.actorId, "ILD-007");
  assert.equal(initial.categories.length, 10);
  assert.deepEqual(initial.news, []);
  assert.match(initial.instanceId, /^[a-f0-9-]+$/u);

  const created = await action(base, manager, { action: "category-create", name: "Demo Engineering" });
  const categoryId = created.id;
  assert.ok(created.version > initial.version);
  const writerList = await snapshot(base, writer);
  assert.equal(writerList.actorId, "ILD-002");
  assert.deepEqual(writerList.categories.find((category) => category.id === categoryId),
    { id: categoryId, name: "Demo Engineering", archived: false });

  const input = {
    title: "Sample bulletin for the demo",
    lead: "Sample content only.",
    body1: ["This bulletin is visible to the other signed test session after review."],
    categoryId,
    kind: "rule",
    dept: "ALL",
    effective: "2026-11-02",
    expires: "2026-12-31",
  };
  const added = await action(base, writer, { action: "submit", article: input });
  assert.match(added.id, /^demo-news-/u);
  assert.equal(added.news.find((article) => article.id === added.id).status, "pending");
  assert.ok(!(await snapshot(base, reader)).news.some((item) => item.id === added.id));
  const pendingArticle = (await snapshot(base, manager)).news.find((article) => article.id === added.id);
  assert.equal(pendingArticle.status, "pending");

  const rejected = await action(base, manager, {
    action: "reject", id: added.id,
    expectedRevision: pendingArticle.revision,
    reason: "Example change requested",
  });
  const rejectedArticle = rejected.news.find((article) => article.id === added.id);
  assert.equal(rejectedArticle.status, "rejected");
  const edited = await action(base, writer, {
    action: "submit", articleId: added.id,
    expectedRevision: rejectedArticle.revision,
    article: { ...input, title: "Updated demo bulletin" },
  });
  assert.equal(edited.id, added.id);
  assert.equal(edited.news.find((article) => article.id === added.id).revision, rejectedArticle.revision + 1);

  await action(base, manager, { action: "category-rename", id: categoryId, name: "Demo Technical News" });
  const staleApproval = await fetch(base + "/api/news-demo/actions", {
    method: "POST",
    headers: { "content-type": "application/json", origin: base, cookie: manager },
    body: JSON.stringify({ action: "approve", id: added.id, expectedRevision: pendingArticle.revision }),
  });
  assert.equal(staleApproval.status, 409);
  assert.equal((await staleApproval.json()).code, "stale_article");
  await action(base, manager, {
    action: "approve", id: added.id,
    expectedRevision: edited.news.find((article) => article.id === added.id).revision,
  });
  const published = (await snapshot(base, reader)).news.find((article) => article.id === added.id);
  assert.equal(published.author, "ILD-002");
  assert.equal(published.approver, "ILD-003");
  assert.equal(published.status, "published");
  assert.equal(published.title, "Updated demo bulletin");
  assert.equal(published.category, "Demo Technical News");
  assert.equal(published.categoryId, categoryId);
  assert.deepEqual(published.readBy, []);
  assert.ok(!Object.hasOwn(published, "readCount"));

  const marked = await action(base, reader, { action: "ack", id: added.id });
  assert.deepEqual(marked.news.find((article) => article.id === added.id).readBy, ["ILD-007"]);
  const authorsView = (await snapshot(base, writer)).news.find((article) => article.id === added.id);
  assert.deepEqual(authorsView.readBy, []);
  assert.equal(authorsView.readCount, 1);
  assert.equal((await snapshot(base, manager)).news.find((article) => article.id === added.id).readCount, 1);
  const repeatedAck = await action(base, reader, { action: "ack", id: added.id });
  assert.equal(repeatedAck.version, marked.version);
  assert.deepEqual(repeatedAck.news.find((article) => article.id === added.id).readBy, ["ILD-007"]);

  await action(base, manager, { action: "category-archive", id: categoryId });
  const archived = await snapshot(base, reader);
  assert.equal(archived.categories.find((category) => category.id === categoryId).archived, true);
  assert.equal(archived.news.find((article) => article.id === added.id).categoryId, categoryId);
  const restored = await action(base, manager, { action: "category-restore", id: categoryId });
  assert.equal(restored.categories.find((category) => category.id === categoryId).archived, false);
  assert.equal(restored.instanceId, initial.instanceId);
});
