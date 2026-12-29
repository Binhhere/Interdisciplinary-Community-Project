import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import staticPortalSession from "../../infra/netlify/functions/portal-session.mjs";
import staticCremaProxy from "../../infra/netlify/functions/crema-proxy.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PORTAL = path.join(ROOT, "apps", "portal");
const SERVER = path.join(PORTAL, "server.mjs");
const PROVISION = path.join(PORTAL, "server", "provision-credential.server.mjs");
const PASSWORD = "QuietRiver!Cedar2026";
const NEXT_PASSWORD = "AmberHarbor!Pine2026";

let tempDir;
let child;
let baseUrl;

function cleanEnvironment() {
  return Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/^(PORTAL_|RAILWAY_|CREMA_|NEWS_DEMO_)/i.test(key)));
}

async function provision(userId) {
  const result = spawn(process.execPath, [PROVISION, userId], {
    cwd: ROOT,
    env: { ...cleanEnvironment(), PORTAL_DATA_DIR: path.join(tempDir, "data") },
    stdio: ["pipe", "pipe", "pipe"],
  });
  result.stdin.end(`${PASSWORD}\n`);
  const [code] = await once(result, "exit");
  assert.equal(code, 0, `Credential provisioning failed for ${userId}`);
}

async function request(route, { method = "GET", cookie, body } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    response,
    body: await response.json(),
    cookie: response.headers.get("set-cookie")?.split(";")[0],
  };
}

async function login(userId, password) {
  return request("/api/portal-auth/session", { method: "POST", body: { userId, password } });
}

before(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "ild-portal-auth-"));
  await provision("ILD-001");
  await provision("ILD-008");
  child = spawn(process.execPath, [SERVER], {
    cwd: ROOT,
    env: {
      ...cleanEnvironment(),
      NODE_ENV: "test",
      PORT: "0",
      PORTAL_BIND_HOST: "127.0.0.1",
      PORTAL_DEMO_AUTH: "0",
      PORTAL_DATA_DIR: path.join(tempDir, "data"),
      PORTAL_DISABLE_RATE_LIMIT: "1",
      CREMA_BACKEND_URL: "http://127.0.0.1:1",
      NEWS_DEMO_SYNC: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  baseUrl = await new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`Portal did not start. ${output}`)), 8000);
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
      const found = output.match(/http:\/\/(?:127\.0\.0\.1|0\.0\.0\.0):(\d+)/);
      if (found) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${found[1]}`);
      }
    });
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Portal exited before start with status ${code}. ${output}`));
    });
  });
});

after(async () => {
  if (child && child.exitCode === null) {
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }
  if (tempDir) await fs.rm(tempDir, { recursive: true, force: true });
});

test("individual credentials gate login, sessions and password changes", async () => {
  assert.equal((await login("ILD-001", "")).response.status, 401);
  assert.equal((await login("ILD-001", "incorrect password")).response.status, 401);

  const signedIn = await login("ILD-001", PASSWORD);
  assert.equal(signedIn.response.status, 200);
  assert.equal(signedIn.body.authenticated, true);
  assert.ok(signedIn.cookie);
  assert.ok(!signedIn.cookie.includes("."), "Session cookie should be an opaque token");
  assert.ok(!JSON.stringify(signedIn.body).includes(signedIn.cookie.split("=")[1]));

  const current = await request("/api/portal-auth/session", { cookie: signedIn.cookie });
  assert.equal(current.body.authenticated, true);
  assert.equal(current.body.demoAuth, false);

  const changed = await request("/api/portal-auth/password", {
    method: "POST",
    cookie: signedIn.cookie,
    body: { currentPassword: PASSWORD, newPassword: NEXT_PASSWORD },
  });
  assert.equal(changed.response.status, 200);
  assert.equal((await request("/api/portal-auth/session", { cookie: signedIn.cookie })).body.authenticated, false);
  assert.equal((await login("ILD-001", PASSWORD)).response.status, 401);
  const renewed = await login("ILD-001", NEXT_PASSWORD);
  assert.equal(renewed.response.status, 200);
  assert.equal((await request("/api/portal-auth/session", { method: "DELETE", cookie: renewed.cookie })).response.status, 200);
  assert.equal((await request("/api/portal/state", { cookie: renewed.cookie })).response.status, 401);
});

test("locking a user revokes its existing session", async () => {
  const employeeLogin = await login("ILD-001", NEXT_PASSWORD);
  const adminLogin = await login("ILD-008", PASSWORD);
  assert.equal(employeeLogin.response.status, 200);
  assert.equal(adminLogin.response.status, 200);

  const lock = await request("/api/portal/admin/users/ILD-001", {
    method: "PATCH",
    cookie: adminLogin.cookie,
    body: { locked: true },
  });
  assert.equal(lock.response.status, 200);
  assert.equal((await request("/api/portal-auth/session", { cookie: employeeLogin.cookie })).body.authenticated, false);
});

test("password reset revokes the old password and all active sessions", async () => {
  const admin = await login("ILD-008", PASSWORD);
  const userRoute = "/api/portal/admin/users/ILD-001";
  const unlock = await request(userRoute, { method: "PATCH", cookie: admin.cookie, body: { locked: false } });
  assert.equal(unlock.response.status, 200);
  const employee = await login("ILD-001", NEXT_PASSWORD);
  assert.equal(employee.response.status, 200);
  const reset = await request(`${userRoute}/reset-password`, { method: "POST", cookie: admin.cookie });
  assert.equal(reset.response.status, 200);
  assert.equal((await request("/api/portal/state", { cookie: employee.cookie })).response.status, 401);
  assert.equal((await login("ILD-001", NEXT_PASSWORD)).response.status, 401);
});

test("static hosting leaves sign-in and protected Crema routes to the Portal server", async () => {
  const root = "https://portal.example.test";
  const route = `${root}/api/portal-auth/session`;
  const session = await staticPortalSession(new Request(route));
  assert.equal((await session.json()).authenticated, false);
  const result = await staticPortalSession(new Request(route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: "ILD-001", password: PASSWORD }),
  }));
  assert.equal(result.status, 503);
  assert.equal(result.headers.get("set-cookie"), null);
  const backlog = await staticCremaProxy(new Request(`${root}/api/crema/backlog`));
  assert.equal(backlog.status, 503);
});
