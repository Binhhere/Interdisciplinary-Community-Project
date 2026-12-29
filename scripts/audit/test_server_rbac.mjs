import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const serverPath = fileURLToPath(new URL("../../apps/portal/server.mjs", import.meta.url));

function extractCookie(res) {
  const setCookies = typeof res.headers.getSetCookie === "function"
    ? res.headers.getSetCookie()
    : [res.headers.get("set-cookie")].filter(Boolean);
  assert.ok(setCookies.length > 0, "Expected Set-Cookie header on login response");
  return setCookies[0].split(";")[0];
}

function asArray(data, candidateKeys = []) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    for (const key of candidateKeys) {
      if (Array.isArray(data[key])) return data[key];
    }
  }
  assert.fail(`Expected array response (or one of [${candidateKeys.join(", ")}]), got: ${JSON.stringify(data)}`);
}

async function waitForExit(child, timeoutMs = 4000) {
  if (child.exitCode !== null || child.signalCode) return;
  const exited = once(child, "exit");
  child.kill();
  const timer = setTimeout(() => {
    if (child.exitCode === null && !child.signalCode) {
      child.kill("SIGKILL");
    }
  }, timeoutMs);
  try {
    await exited;
  } finally {
    clearTimeout(timer);
  }
}

describe("iLD Portal Server RBAC, Privacy & Dual-Control Invariants", () => {
  let tempDir = "";
  let child = null;
  let baseUrl = "";
  const cookies = {};

  async function api(urlPath, { method = "GET", cookie = null, body = undefined } = {}) {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    if (body !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const rawText = await res.text();
    let data = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = rawText;
    }
    return { status: res.status, ok: res.ok, headers: res.headers, data, rawText };
  }

  async function loginAs(userId) {
    const res = await fetch(`${baseUrl}/api/portal-auth/session`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    const text = await res.text();
    assert.equal(res.status, 200, `Login failed for ${userId}: ${res.status} ${text}`);
    const parsed = JSON.parse(text);
    assert.equal(parsed.authenticated, true);
    assert.equal(parsed.userId, userId);
    return extractCookie(res);
  }

  before(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "ild-portal-rbac-"));
    child = spawn(process.execPath, [serverPath], {
      env: {
        ...process.env,
        PORT: "0",
        NODE_ENV: "test",
        NEWS_DEMO_SYNC: "0",
        RAILWAY_ENVIRONMENT_ID: "",
        RAILWAY_PROJECT_ID: "",
        PORTAL_HR_PASSWORD: "",
        PORTAL_SESSION_SECRET: "local-rbac-test-secret",
        PORTAL_DEMO_AUTH: "1",
        PORTAL_DATA_DIR: path.join(tempDir, "data"),
        PORTAL_DISABLE_RATE_LIMIT: "1",
        CREMA_BACKEND_URL: "http://127.0.0.1:1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    baseUrl = await new Promise((resolve, reject) => {
      let stdoutLogs = "";
      let stderrLogs = "";
      const timeout = setTimeout(() => {
        reject(new Error(`Server did not start in time. stdout=${stdoutLogs} stderr=${stderrLogs}`));
      }, 8000);
      child.once("error", (err) => {
        clearTimeout(timeout);
        reject(err);
      });
      child.once("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error(`Server exited prematurely with code ${code}. stderr=${stderrLogs}`));
      });
      child.stderr.on("data", (chunk) => {
        stderrLogs += chunk.toString();
      });
      child.stdout.on("data", (chunk) => {
        stdoutLogs += chunk.toString();
        const match = stdoutLogs.match(/http:\/\/(127\.0\.0\.1|0\.0\.0\.0):(\d+)/u);
        if (match) {
          clearTimeout(timeout);
          resolve(`http://127.0.0.1:${match[2]}`);
        }
      });
    });

    for (const userId of ["ILD-001", "ILD-002", "ILD-003", "ILD-004", "ILD-006", "ILD-007", "ILD-008"]) {
      cookies[userId] = await loginAs(userId);
    }
  });

  after(async () => {
    if (child) {
      await waitForExit(child);
    }
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  });

  test("unauthenticated requests to /api/portal/* are rejected with 401", async () => {
    const res = await api("/api/portal/state");
    assert.equal(res.status, 401);
  });

  test("(a) Anonymous isolation: T-SRV-002 & HRC-002 restricted strictly to HR Manager (ILD-003) and GD (ILD-004)", async () => {
    for (const userId of ["ILD-001", "ILD-002", "ILD-008"]) {
      const cookie = cookies[userId];

      const anonTicket = await api("/api/portal/tickets/T-SRV-002", { cookie });
      assert.equal(anonTicket.status, 403, `${userId} must get 403 on GET /api/portal/tickets/T-SRV-002`);

      const anonChat = await api("/api/portal/hr-chat/HRC-002", { cookie });
      assert.equal(anonChat.status, 403, `${userId} must get 403 on GET /api/portal/hr-chat/HRC-002`);

      const stateRes = await api("/api/portal/state", { cookie });
      assert.equal(stateRes.status, 200);
      assert.ok(
        !(stateRes.data.tickets || []).some((t) => t.id === "T-SRV-002"),
        `${userId} state must not include anonymous ticket T-SRV-002`
      );
      assert.ok(
        !(stateRes.data.hrLiveSessions || []).some((c) => c.id === "HRC-002"),
        `${userId} state must not include anonymous HR chat HRC-002`
      );

      const ticketListRes = await api("/api/portal/tickets", { cookie });
      assert.equal(ticketListRes.status, 200);
      const tickets = asArray(ticketListRes.data, ["tickets", "items"]);
      assert.ok(
        !tickets.some((t) => t.id === "T-SRV-002"),
        `${userId} /api/portal/tickets must not include T-SRV-002`
      );

      const chatListRes = await api("/api/portal/hr-chat", { cookie });
      assert.equal(chatListRes.status, 200);
      const chats = asArray(chatListRes.data, ["sessions", "hrLiveSessions", "items"]);
      assert.ok(
        !chats.some((c) => c.id === "HRC-002"),
        `${userId} /api/portal/hr-chat must not include HRC-002`
      );
    }

    for (const userId of ["ILD-003", "ILD-004"]) {
      const cookie = cookies[userId];

      const anonTicket = await api("/api/portal/tickets/T-SRV-002", { cookie });
      assert.equal(anonTicket.status, 200, `${userId} must be allowed to read T-SRV-002`);
      assert.equal(anonTicket.data.id, "T-SRV-002");
      assert.equal(anonTicket.data.anonymous, true);

      const anonChat = await api("/api/portal/hr-chat/HRC-002", { cookie });
      assert.equal(anonChat.status, 200, `${userId} must be allowed to read HRC-002`);
      assert.equal(anonChat.data.id, "HRC-002");
      assert.equal(anonChat.data.anonymous, true);
      assert.equal(anonChat.data.userId, null, "Anonymous HR chat must hide sender userId from confidential reviewers");

      const stateRes = await api("/api/portal/state", { cookie });
      assert.equal(stateRes.status, 200);
      assert.ok((stateRes.data.tickets || []).some((t) => t.id === "T-SRV-002"));
      assert.ok((stateRes.data.hrLiveSessions || []).some((c) => c.id === "HRC-002"));
    }
  });

  test("(b) HR chat privacy boundary: messages prior to hrSeenFromMsgId never leak to HR roles", async () => {
    for (const hrUser of ["ILD-002", "ILD-003"]) {
      const cookie = cookies[hrUser];

      const chatRes = await api("/api/portal/hr-chat/HRC-001", { cookie });
      assert.equal(chatRes.status, 200, `${hrUser} should read HRC-001`);
      assert.ok(
        !chatRes.rawText.includes("[LỊCH SỬ CŨ RIÊNG TƯ]"),
        `${hrUser} response MUST NOT contain pre-handoff private text`
      );
      const msgIds = (chatRes.data.messages || []).map((m) => m.id);
      assert.ok(!msgIds.includes("HCM-1"), `${hrUser} must not receive HCM-1`);
      assert.ok(!msgIds.includes("HCM-2"), `${hrUser} must not receive HCM-2`);
      assert.equal(msgIds[0], "HCM-3", `${hrUser} visible messages must start at hrSeenFromMsgId (HCM-3)`);

      const listRes = await api("/api/portal/hr-chat", { cookie });
      assert.equal(listRes.status, 200);
      assert.ok(!listRes.rawText.includes("[LỊCH SỬ CŨ RIÊNG TƯ]"));

      const stateRes = await api("/api/portal/state", { cookie });
      assert.equal(stateRes.status, 200);
      assert.ok(!stateRes.rawText.includes("[LỊCH SỬ CŨ RIÊNG TƯ]"));
    }

    const ownerRes = await api("/api/portal/hr-chat/HRC-001", { cookie: cookies["ILD-001"] });
    assert.equal(ownerRes.status, 200);
    const ownerMsgIds = (ownerRes.data.messages || []).map((m) => m.id);
    assert.ok(ownerMsgIds.includes("HCM-1"), "Owner ILD-001 must still see HCM-1");
    assert.ok(ownerMsgIds.includes("HCM-2"), "Owner ILD-001 must still see HCM-2");
    assert.ok(ownerMsgIds.includes("HCM-3"), "Owner ILD-001 must still see HCM-3");
    assert.ok(ownerRes.rawText.includes("[LỊCH SỬ CŨ RIÊNG TƯ]"), "Owner must retain full prior thread");
  });

  test("(c) BCC stripping: recipient, CC, BCC, sender, and HR Manager see exact allowed fields on C-SRV-001", async () => {
    async function getCardFor(userId) {
      const res = await api("/api/portal/cc-bcc/cards", { cookie: cookies[userId] });
      assert.equal(res.status, 200, `${userId} failed GET /api/portal/cc-bcc/cards`);
      const cards = asArray(res.data, ["items", "cards"]);
      const card = cards.find((c) => c.id === "C-SRV-001");
      assert.ok(card, `${userId} expected to see C-SRV-001`);
      return card;
    }

    const recipientCard = await getCardFor("ILD-007");
    assert.equal(Object.hasOwn(recipientCard, "bcc"), false, "Recipient ILD-007 must have NO bcc field");
    assert.equal(recipientCard.viewerIsBcc, false);

    const ccCard = await getCardFor("ILD-006");
    assert.equal(Object.hasOwn(ccCard, "bcc"), false, "CC ILD-006 must have NO bcc field");
    assert.equal(ccCard.viewerIsBcc, false);

    const bccCard = await getCardFor("ILD-002");
    assert.equal(Object.hasOwn(bccCard, "bcc"), false, "BCC ILD-002 must have NO bcc list");
    assert.equal(bccCard.viewerIsBcc, true, "BCC ILD-002 must have viewerIsBcc === true");
    assert.ok(!JSON.stringify(bccCard).includes("ILD-003"), "BCC ILD-002 must not see fellow BCC user ILD-003");

    const senderCard = await getCardFor("ILD-001");
    assert.ok(Array.isArray(senderCard.bcc), "Sender ILD-001 must see full bcc list");
    assert.deepEqual([...senderCard.bcc].sort(), ["ILD-002", "ILD-003"]);
    assert.equal(senderCard.viewerIsBcc, false);

    const hrMgrCard = await getCardFor("ILD-003");
    assert.ok(Array.isArray(hrMgrCard.bcc), "HR Manager ILD-003 must see full bcc list");
    assert.deepEqual([...hrMgrCard.bcc].sort(), ["ILD-002", "ILD-003"]);
    assert.equal(hrMgrCard.viewerIsBcc, true);
  });

  test("(d) 4-Path Dual-Control & Anti-Privilege-Escalation + Audit Log RBAC", async () => {
    // 1. IT Admin self-role-change forbidden
    const selfChange = await api("/api/portal/admin/users/ILD-008", {
      method: "PATCH",
      cookie: cookies["ILD-008"],
      body: { role: "HR_MANAGER" },
    });
    assert.equal(selfChange.status, 403, "IT Admin changing own role must return 403");

    // 2. Non-admin reading audit log forbidden
    const nonAdminAudit = await api("/api/portal/admin/audit", { cookie: cookies["ILD-001"] });
    assert.equal(nonAdminAudit.status, 403, "Engineer ILD-001 reading audit log must return 403");

    // Path 1: Creating new user with HR_MANAGER role -> PENDING_DUAL_APPROVAL (not created yet)
    const path1 = await api("/api/portal/admin/users", {
      method: "POST",
      cookie: cookies["ILD-008"],
      body: {
        name: "Pham Dual Manager",
        username: "dual.hrmgr",
        email: "dual.hrmgr@ildcoffee.vn",
        role: "HR_MANAGER",
        department: "Nhân sự",
      },
    });
    assert.ok(path1.status === 200 || path1.status === 202, `Path 1 expected 200/202, got ${path1.status}`);
    assert.equal(path1.data.status, "PENDING_DUAL_APPROVAL");
    assert.ok(path1.data.approval?.id, "Path 1 must return approval.id");

    const usersBeforeApprove = asArray(
      (await api("/api/portal/admin/users", { cookie: cookies["ILD-008"] })).data,
      ["users", "items"]
    );
    assert.ok(
      !usersBeforeApprove.some((u) => u.username === "dual.hrmgr"),
      "User from Path 1 must NOT be created before Dual-Control approval"
    );

    // Path 2: Changing ILD-001 to HR_MANAGER -> PENDING_DUAL_APPROVAL
    const path2 = await api("/api/portal/admin/users/ILD-001", {
      method: "PATCH",
      cookie: cookies["ILD-008"],
      body: { role: "HR_MANAGER" },
    });
    assert.ok(path2.status === 200 || path2.status === 202, `Path 2 expected 200/202, got ${path2.status}`);
    assert.equal(path2.data.status, "PENDING_DUAL_APPROVAL");
    assert.ok(path2.data.approval?.id);

    // Path 3a: Resetting password of ILD-003 (HR_MANAGER) -> PENDING_DUAL_APPROVAL
    const path3Reset = await api("/api/portal/admin/users/ILD-003/reset-password", {
      method: "POST",
      cookie: cookies["ILD-008"],
      body: {},
    });
    assert.ok(path3Reset.status === 200 || path3Reset.status === 202, `Path 3 reset expected 200/202, got ${path3Reset.status}`);
    assert.equal(path3Reset.data.status, "PENDING_DUAL_APPROVAL");
    assert.ok(path3Reset.data.approval?.id);

    // Path 3b: Changing email of ILD-003 (HR_MANAGER) -> PENDING_DUAL_APPROVAL
    const path3Email = await api("/api/portal/admin/users/ILD-003", {
      method: "PATCH",
      cookie: cookies["ILD-008"],
      body: { email: "chi.c.new@ildcoffee.vn" },
    });
    assert.ok(path3Email.status === 200 || path3Email.status === 202, `Path 3 email expected 200/202, got ${path3Email.status}`);
    assert.equal(path3Email.data.status, "PENDING_DUAL_APPROVAL");
    assert.ok(path3Email.data.approval?.id);

    // Path 4: Importing config JSON with 'security' key -> PENDING_DUAL_APPROVAL
    const path4 = await api("/api/portal/admin/config/import", {
      method: "POST",
      cookie: cookies["ILD-008"],
      body: { security: { sessionTimeoutHours: 6 } },
    });
    assert.ok(path4.status === 200 || path4.status === 202, `Path 4 expected 200/202, got ${path4.status}`);
    assert.equal(path4.data.status, "PENDING_DUAL_APPROVAL");
    assert.ok(path4.data.approval?.id);

    const approvalId1 = path1.data.approval.id;
    const approvalId4 = path4.data.approval.id;

    // Non-sensitive role (ILD-002 HR Handler) trying to approve -> 403
    const handlerApprove = await api(`/api/portal/admin/approvals/${approvalId1}/decide`, {
      method: "POST",
      cookie: cookies["ILD-002"],
      body: { decision: "approve" },
    });
    assert.equal(handlerApprove.status, 403, "HR Handler ILD-002 must get 403 when trying to approve Dual-Control");

    // IT Admin (ILD-008) trying to self-approve -> 403
    const selfApprove = await api(`/api/portal/admin/approvals/${approvalId1}/decide`, {
      method: "POST",
      cookie: cookies["ILD-008"],
      body: { decision: "approve" },
    });
    assert.equal(selfApprove.status, 403, "IT Admin ILD-008 must get 403 when trying to self-approve");

    // HR Manager (ILD-003) approves Path 1 -> applies user creation & writes DUAL_CONTROL_APPROVED audit log
    const approved1 = await api(`/api/portal/admin/approvals/${approvalId1}/decide`, {
      method: "POST",
      cookie: cookies["ILD-003"],
      body: { decision: "approve" },
    });
    assert.equal(approved1.status, 200);
    assert.equal(approved1.data.status, "APPROVED");

    const usersAfterApprove = asArray(
      (await api("/api/portal/admin/users", { cookie: cookies["ILD-003"] })).data,
      ["users", "items"]
    );
    const createdHrMgr = usersAfterApprove.find((u) => u.username === "dual.hrmgr");
    assert.ok(createdHrMgr, "Approved Path 1 user must now exist in users list");
    assert.equal(createdHrMgr.role, "HR_MANAGER");

    // General Director (ILD-004) approves Path 4 -> applies config change & writes DUAL_CONTROL_APPROVED
    const approved4 = await api(`/api/portal/admin/approvals/${approvalId4}/decide`, {
      method: "POST",
      cookie: cookies["ILD-004"],
      body: { decision: "approve" },
    });
    assert.equal(approved4.status, 200);
    assert.equal(approved4.data.status, "APPROVED");

    const stateAfterConfig = await api("/api/portal/state", { cookie: cookies["ILD-004"] });
    assert.equal(stateAfterConfig.status, 200);
    assert.equal(stateAfterConfig.data.systemConfig.security.sessionTimeoutHours, 6);
    assert.equal(stateAfterConfig.data.systemConfig.security.dualControlRequired, true);

    const auditRes = await api("/api/portal/admin/audit", { cookie: cookies["ILD-003"] });
    assert.equal(auditRes.status, 200);
    const logs = asArray(auditRes.data, ["auditLogs", "logs", "items"]);
    assert.ok(
      logs.some((entry) => entry.action === "DUAL_CONTROL_APPROVED" && entry.target === approvalId1),
      "Audit log must record DUAL_CONTROL_APPROVED for Path 1 approval"
    );
    assert.ok(
      logs.some((entry) => entry.action === "DUAL_CONTROL_APPROVED" && entry.target === approvalId4),
      "Audit log must record DUAL_CONTROL_APPROVED for Path 4 approval"
    );
  });

  test("(e) 1-person = 1 unique email: duplicate email rejected with 409 DUPLICATE_EMAIL", async () => {
    const dup = await api("/api/portal/admin/users", {
      method: "POST",
      cookie: cookies["ILD-008"],
      body: {
        name: "Duplicate Email Engineer",
        username: "dup.email.test",
        email: "anh.a@ildcoffee.vn",
        role: "ENGINEER",
        department: "Kỹ thuật",
      },
    });
    assert.equal(dup.status, 409, `Expected 409 on duplicate email, got ${dup.status}`);
    assert.equal(dup.data.code, "DUPLICATE_EMAIL");

    const dupCase = await api("/api/portal/admin/users", {
      method: "POST",
      cookie: cookies["ILD-008"],
      body: {
        name: "Duplicate Uppercase Email",
        username: "dup.email.upper",
        email: "ANH.A@ILDCOFFEE.VN",
        role: "ENGINEER",
        department: "Kỹ thuật",
      },
    });
    assert.equal(dupCase.status, 409);
    assert.equal(dupCase.data.code, "DUPLICATE_EMAIL");
  });

  test("Only HR roles can manage availability without changing director chat access", async () => {
    const path = "/api/portal/hr-chat/presence";
    for (const user of ["ILD-001", "ILD-004"]) {
      const denied = await api(path, { method: "PATCH", cookie: cookies[user], body: { online: false } });
      assert.equal(denied.status, 403);
    }
    const directorChats = await api("/api/portal/hr-chat", { cookie: cookies["ILD-004"] });
    assert.equal(directorChats.status, 200);
    for (const [user, online] of [["ILD-002", false], ["ILD-003", true]]) {
      const changed = await api(path, { method: "PATCH", cookie: cookies[user], body: { online } });
      assert.equal(changed.status, 200);
      assert.equal(changed.data.online, online);
    }
  });

  test("(f) State Machine + Serialized Concurrent Writes (10 parallel POST /api/portal/tickets)", async () => {
    const escalated = await api("/api/portal/hr-chat/HRC-001/escalate", {
      method: "POST",
      cookie: cookies["ILD-002"],
      body: { title: "Kiểm tra phụ cấp độc hại tháng 10", serviceType: "payroll" },
    });
    assert.ok(
      escalated.status === 200 || escalated.status === 201,
      `Expected 200/201 on escalate, got ${escalated.status}: ${escalated.rawText}`
    );
    assert.equal(escalated.data.session.status, "escalated");
    assert.ok(escalated.data.ticket?.code, "Escalation must create a linked ticket with a code");
    assert.equal(escalated.data.session.linkedTicketCode, escalated.data.ticket.code);
    assert.equal(escalated.data.ticket.linkedChatId, "HRC-001");

    // Trying escalated -> closed must fail with 409 INVALID_TRANSITION
    const invalidClose = await api("/api/portal/hr-chat/HRC-001/close", {
      method: "POST",
      cookie: cookies["ILD-002"],
      body: { rating: 5 },
    });
    assert.equal(invalidClose.status, 409, `Expected 409 on escalated -> closed, got ${invalidClose.status}`);
    assert.equal(invalidClose.data.code, "INVALID_TRANSITION");

    // 10 concurrent ticket writes must serialize cleanly with zero lost writes and valid JSON on disk
    const parallelWrites = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        api("/api/portal/tickets", {
          method: "POST",
          cookie: cookies["ILD-001"],
          body: {
            title: `Concurrent Ticket #${idx + 1}`,
            body: `Yêu cầu kiểm thử ghi đồng thời số ${idx + 1} trên cổng nội bộ.`,
            ticketType: "request",
            serviceType: "payroll",
            anonymous: false,
          },
        })
      )
    );

    const createdIds = new Set();
    const createdCodes = new Set();
    for (const [idx, res] of parallelWrites.entries()) {
      assert.ok(
        res.status === 200 || res.status === 201,
        `Concurrent write #${idx + 1} failed with ${res.status}: ${res.rawText}`
      );
      assert.ok(res.data?.id, `Concurrent write #${idx + 1} missing ticket id`);
      assert.ok(res.data?.code, `Concurrent write #${idx + 1} missing ticket code`);
      createdIds.add(res.data.id);
      createdCodes.add(res.data.code);
    }
    assert.equal(createdIds.size, 10, "All 10 concurrent writes must produce distinct ticket IDs");
    assert.equal(createdCodes.size, 10, "All 10 concurrent writes must produce distinct ticket codes");

    // Verify clean atomic JSON persistence on disk
    const demoDataDir = path.join(tempDir, "data", ".demo-auth");
    const stateFilePath = path.join(demoDataDir, "portal-state.json");
    const persistedRaw = await fs.readFile(stateFilePath, "utf8");
    const persisted = JSON.parse(persistedRaw);
    const persistedIds = new Set((persisted.tickets || []).map((t) => t.id));
    for (const id of createdIds) {
      assert.ok(persistedIds.has(id), `Persisted portal-state.json missing ticket ${id}`);
    }
    const dirEntries = await fs.readdir(demoDataDir);
    assert.deepEqual(
      dirEntries.filter((f) => f.endsWith(".tmp")),
      [],
      "No temporary atomic-write files should remain in PORTAL_DATA_DIR"
    );
  });

  test("(g) Security headers present on static & API responses and server/ folder blocked", async () => {
    const endpoints = [
      { path: "/healthz", cookie: null },
      { path: "/api/portal/state", cookie: cookies["ILD-001"] },
      { path: "/index.html", cookie: null },
    ];

    for (const ep of endpoints) {
      const res = await api(ep.path, { cookie: ep.cookie });
      assert.equal(res.status, 200, `Expected 200 on ${ep.path}`);
      assert.equal(
        (res.headers.get("x-content-type-options") || "").toLowerCase(),
        "nosniff",
        `${ep.path} missing X-Content-Type-Options: nosniff`
      );
      assert.ok(
        res.headers.get("x-frame-options"),
        `${ep.path} missing X-Frame-Options`
      );
      assert.ok(
        (res.headers.get("content-security-policy") || "").includes("default-src"),
        `${ep.path} missing Content-Security-Policy`
      );
      assert.ok(
        res.headers.get("referrer-policy"),
        `${ep.path} missing Referrer-Policy`
      );
    }

    const leakedServer = await api("/server/portal-store.server.mjs");
    assert.equal(leakedServer.status, 404, "Direct static access to server/ folder must return 404");
  });

  test("(h) PATCH /api/portal/tickets/:id lifecycle state machine, HR RBAC & illegal transitions", async () => {
    const created = await api("/api/portal/tickets", {
      method: "POST",
      cookie: cookies["ILD-001"],
      body: {
        title: "Kiểm tra đồng bộ vòng đời phiếu W2",
        body: "Đề nghị HR kiểm tra chi tiết phụ cấp chuyên cần tháng 11.",
        ticketType: "request",
        serviceType: "payroll",
        anonymous: false,
      },
    });
    assert.equal(created.status, 201, `Create ticket failed: ${created.status} ${created.rawText}`);
    const tId = created.data.id;
    const tCode = created.data.code;
    assert.equal(created.data.status, "new");

    // Non-HR users (owner ILD-001 and IT Admin ILD-008) cannot mutate workflow fields
    for (const nonHr of ["ILD-001", "ILD-008"]) {
      for (const payload of [
        { assignee: "ILD-002" },
        { status: "assigned" },
        { slaPaused: true, pauseReason: "Test" },
        { primaryDept: "TECH" },
        { closeRequested: true, requestClose: true },
      ]) {
        const denied = await api(`/api/portal/tickets/${tId}`, {
          method: "PATCH",
          cookie: cookies[nonHr],
          body: payload,
        });
        assert.equal(
          denied.status,
          403,
          `${nonHr} must get 403 on PATCH ${JSON.stringify(payload)}, got ${denied.status}: ${denied.rawText}`
        );
        assert.equal(denied.data?.code, "FORBIDDEN");
      }
    }

    // Illegal jumps from 'new'
    for (const illegalStatus of ["waiting", "done"]) {
      const badJump = await api(`/api/portal/tickets/${tId}`, {
        method: "PATCH",
        cookie: cookies["ILD-002"],
        body: { status: illegalStatus },
      });
      assert.equal(
        badJump.status,
        409,
        `Illegal jump new -> ${illegalStatus} must return 409, got ${badJump.status}: ${badJump.rawText}`
      );
      assert.equal(badJump.data?.code, "INVALID_TRANSITION");
    }

    // Legal transition: new -> assigned + assign
    const stepAssigned = await api(`/api/portal/tickets/${tId}`, {
      method: "PATCH",
      cookie: cookies["ILD-002"],
      body: { assignee: "ILD-002", status: "assigned" },
    });
    assert.equal(stepAssigned.status, 200, `new -> assigned failed: ${stepAssigned.status} ${stepAssigned.rawText}`);
    assert.equal(stepAssigned.data.status, "assigned");
    assert.equal(stepAssigned.data.assignee, "ILD-002");

    // Legal transition: assigned -> progress + primaryDept + routingNote
    const stepProgress = await api(`/api/portal/tickets/${tId}`, {
      method: "PATCH",
      cookie: cookies["ILD-002"],
      body: { status: "progress", primaryDept: "TECH", routingNote: "Phối hợp đối chiếu dữ liệu" },
    });
    assert.equal(stepProgress.status, 200, `assigned -> progress failed: ${stepProgress.status} ${stepProgress.rawText}`);
    assert.equal(stepProgress.data.status, "progress");
    assert.equal(stepProgress.data.primaryDept, "TECH");

    // Legal transition: progress -> waiting + slaPaused
    const stepWaiting = await api(`/api/portal/tickets/${tId}`, {
      method: "PATCH",
      cookie: cookies["ILD-002"],
      body: { status: "waiting", slaPaused: true, pauseReason: "Chờ kỹ sư bổ sung bảng công" },
    });
    assert.equal(stepWaiting.status, 200, `progress -> waiting failed: ${stepWaiting.status} ${stepWaiting.rawText}`);
    assert.equal(stepWaiting.data.status, "waiting");
    assert.equal(stepWaiting.data.slaPaused, true);

    // Legal transition: waiting -> progress + resume SLA
    const stepResumed = await api(`/api/portal/tickets/${tId}`, {
      method: "PATCH",
      cookie: cookies["ILD-002"],
      body: { status: "progress", slaPaused: false },
    });
    assert.equal(stepResumed.status, 200, `waiting -> progress failed: ${stepResumed.status} ${stepResumed.rawText}`);
    assert.equal(stepResumed.data.status, "progress");
    assert.equal(stepResumed.data.slaPaused, false);

    // Closure request without prematurely setting status='done'
    const stepCloseReq = await api(`/api/portal/tickets/${tId}`, {
      method: "PATCH",
      cookie: cookies["ILD-002"],
      body: { requestClose: true, closeRequested: true },
    });
    assert.equal(stepCloseReq.status, 200, `closeRequested failed: ${stepCloseReq.status} ${stepCloseReq.rawText}`);
    assert.equal(stepCloseReq.data.closeRequested, true);
    assert.notEqual(stepCloseReq.data.status, "done", "requestClose must not prematurely mark ticket done");

    // Legal transition: progress -> done
    const stepDone = await api(`/api/portal/tickets/${tId}`, {
      method: "PATCH",
      cookie: cookies["ILD-002"],
      body: { status: "done" },
    });
    assert.equal(stepDone.status, 200, `progress -> done failed: ${stepDone.status} ${stepDone.rawText}`);
    assert.equal(stepDone.data.status, "done");

    // Any workflow mutation after 'done' must return 409 INVALID_TRANSITION
    for (const afterDonePayload of [
      { status: "progress" },
      { assignee: "ILD-003" },
      { slaPaused: true },
      { primaryDept: "HR" },
    ]) {
      const blocked = await api(`/api/portal/tickets/${tId}`, {
        method: "PATCH",
        cookie: cookies["ILD-002"],
        body: afterDonePayload,
      });
      assert.equal(
        blocked.status,
        409,
        `Mutation after done (${JSON.stringify(afterDonePayload)}) must return 409, got ${blocked.status}: ${blocked.rawText}`
      );
      assert.equal(blocked.data?.code, "INVALID_TRANSITION");
    }

    // Verify audit entries exist for named ticket
    const auditRes = await api("/api/portal/admin/audit", { cookie: cookies["ILD-003"] });
    assert.equal(auditRes.status, 200);
    const logs = asArray(auditRes.data, ["auditLogs", "logs", "items"]);
    assert.ok(
      logs.some((e) => e.action === "TICKET_UPDATED" && (e.target === tCode || e.target === tId)),
      `Audit log must record TICKET_UPDATED for ${tCode}`
    );
    assert.ok(
      logs.some((e) => e.action === "TICKET_CLOSED" && (e.target === tCode || e.target === tId)),
      `Audit log must record TICKET_CLOSED for ${tCode}`
    );
  });

  test("(i) PATCH /api/portal/tickets/:id owner-only CSAT 1..5 rating & validation", async () => {
    const created = await api("/api/portal/tickets", {
      method: "POST",
      cookie: cookies["ILD-001"],
      body: {
        title: "Kiểm thử đánh giá CSAT chỉ dành cho chủ phiếu",
        body: "Xác nhận chỉ người tạo phiếu mới được đánh giá 1 đến 5 sao.",
        ticketType: "request",
        serviceType: "document",
        anonymous: false,
      },
    });
    assert.equal(created.status, 201);
    const tId = created.data.id;
    const tCode = created.data.code;

    // Close ticket via HR Handler
    const assigned = await api(`/api/portal/tickets/${tId}`, {
      method: "PATCH",
      cookie: cookies["ILD-002"],
      body: { assignee: "ILD-002", status: "assigned" },
    });
    assert.equal(assigned.status, 200);
    const closed = await api(`/api/portal/tickets/${tId}`, {
      method: "PATCH",
      cookie: cookies["ILD-002"],
      body: { status: "done" },
    });
    assert.equal(closed.status, 200);

    // HR Handler, HR Manager, General Director, and unrelated engineer CANNOT rate -> 403 FORBIDDEN
    for (const nonOwner of ["ILD-002", "ILD-003", "ILD-004", "ILD-007"]) {
      const hrRate = await api(`/api/portal/tickets/${tId}`, {
        method: "PATCH",
        cookie: cookies[nonOwner],
        body: { rating: 5 },
      });
      assert.equal(
        hrRate.status,
        403,
        `${nonOwner} attempting CSAT rating must return 403, got ${hrRate.status}: ${hrRate.rawText}`
      );
      assert.equal(hrRate.data?.code, "FORBIDDEN");
    }

    // Out-of-range or non-integer ratings by owner -> 400 INVALID_RATING
    for (const badRating of [0, 6, -1, 3.5, "five"]) {
      const invalid = await api(`/api/portal/tickets/${tId}`, {
        method: "PATCH",
        cookie: cookies["ILD-001"],
        body: { rating: badRating },
      });
      assert.equal(
        invalid.status,
        400,
        `Out-of-range rating ${JSON.stringify(badRating)} must return 400, got ${invalid.status}: ${invalid.rawText}`
      );
      assert.equal(invalid.data?.code, "INVALID_RATING");
    }

    // Owner valid CSAT 1..5 succeeds & persists
    const rated = await api(`/api/portal/tickets/${tId}`, {
      method: "PATCH",
      cookie: cookies["ILD-001"],
      body: { rating: 5 },
    });
    assert.equal(rated.status, 200, `Owner CSAT rating failed: ${rated.status} ${rated.rawText}`);
    assert.equal(rated.data.rating, 5);

    const fetched = await api(`/api/portal/tickets/${tId}`, { cookie: cookies["ILD-001"] });
    assert.equal(fetched.status, 200);
    assert.equal(fetched.data.rating, 5);

    const auditRes = await api("/api/portal/admin/audit", { cookie: cookies["ILD-003"] });
    const logs = asArray(auditRes.data, ["auditLogs", "logs", "items"]);
    assert.ok(
      logs.some((e) => e.action === "TICKET_RATED" && (e.target === tCode || e.target === tId)),
      `Audit log must record TICKET_RATED for ${tCode}`
    );
  });

  test("(j) Anonymous ticket capability lookup, owner reissue, sensitive-role RBAC & audit privacy", async () => {
    const secretTitle = "ANON_SECRET_TITLE_W2_991";
    const secretBody = "ANON_SECRET_BODY_W2_991 phản ánh bảo mật cần cô lập danh tính.";
    const secretReply = "ANON_SECRET_REPLY_W2_991 thông tin bổ sung từ người gửi ẩn danh.";

    const created = await api("/api/portal/tickets", {
      method: "POST",
      cookie: cookies["ILD-001"],
      body: {
        title: secretTitle,
        body: secretBody,
        ticketType: "report",
        serviceType: "report",
        anonymous: true,
      },
    });
    assert.equal(created.status, 201, `Anonymous create failed: ${created.status} ${created.rawText}`);
    const anonId = created.data.id;
    const anonCode = created.data.code;
    const lookupKey = created.data.lookupKey;
    assert.match(lookupKey, /^[A-Za-z0-9_-]{43}$/u, "Creation must return a random 256-bit lookup key once");
    assert.equal(created.data.anonymous, true);
    assert.equal(created.data.creator, null);
    assert.equal(Object.hasOwn(created.data, "lookupOwnerId"), false, "lookupOwnerId must never be exposed");
    assert.equal(Object.hasOwn(created.data, "lookupKeyDigest"), false, "Key digest must never be exposed");

    // HR Handler (ILD-002, non-sensitive) MUST be forbidden from reading or mutating anonymous ticket
    const hrHandlerGet = await api(`/api/portal/tickets/${anonCode}`, { cookie: cookies["ILD-002"] });
    assert.equal(hrHandlerGet.status, 403);
    const hrHandlerPatch = await api(`/api/portal/tickets/${anonCode}`, {
      method: "PATCH",
      cookie: cookies["ILD-002"],
      body: { status: "progress" },
    });
    assert.equal(hrHandlerPatch.status, 403);
    assert.equal(hrHandlerPatch.data?.code, "FORBIDDEN");

    const predictableCodeRead = await api(`/api/portal/tickets/${anonCode}?lookup=${encodeURIComponent(anonCode)}`, { cookie: cookies["ILD-007"] });
    assert.equal(predictableCodeRead.status, 403, "Public Ticket ID must not act as a lookup credential");
    const invalidKeyRead = await api(`/api/portal/tickets/${anonCode}/lookup`, {
      method: "POST", cookie: cookies["ILD-007"], body: { lookupKey: "A".repeat(43) },
    });
    assert.equal(invalidKeyRead.status, 403, "Invalid lookup key must not read the ticket");

    // A different authenticated user with the separate bearer key can read and reply anonymously.
    const lookupRead = await api(`/api/portal/tickets/${anonCode}/lookup`, {
      method: "POST", cookie: cookies["ILD-007"], body: { lookupKey },
    });
    assert.equal(lookupRead.status, 200, `Lookup read failed: ${lookupRead.status} ${lookupRead.rawText}`);
    assert.equal(lookupRead.data.code, anonCode);
    assert.equal(Object.hasOwn(lookupRead.data, "lookupOwnerId"), false);
    assert.equal(Object.hasOwn(lookupRead.data, "lookupKeyDigest"), false);
    assert.equal(lookupRead.data.viewerScope, "lookup");

    const lookupReply = await api(`/api/portal/tickets/${anonCode}/reply`, {
      method: "POST",
      cookie: cookies["ILD-007"],
      body: { text: secretReply, lookupKey },
    });
    assert.equal(lookupReply.status, 200, `Lookup reply failed: ${lookupReply.status} ${lookupReply.rawText}`);
    assert.equal(lookupReply.data.senderId, null, "Anonymous sender reply must not leak senderId");

    // A capability key grants read and reply access only.
    for (const forbiddenPatch of [
      { assignee: "ILD-004" },
      { status: "progress" },
      { slaPaused: true },
      { primaryDept: "QA" },
      { requestClose: true, closeRequested: true },
    ]) {
      const denied = await api(`/api/portal/tickets/${anonCode}`, {
        method: "PATCH",
        cookie: cookies["ILD-007"],
        body: { ...forbiddenPatch, lookupKey },
      });
      assert.equal(
        denied.status,
        403,
        `Lookup-only caller must get 403 on ${JSON.stringify(forbiddenPatch)}, got ${denied.status}: ${denied.rawText}`
      );
      assert.equal(denied.data?.code, "FORBIDDEN");
    }

    // Sensitive role (ILD-003 HR Manager) processes anonymous ticket cleanly
    const mgrProg = await api(`/api/portal/tickets/${anonCode}`, {
      method: "PATCH",
      cookie: cookies["ILD-003"],
      body: { assignee: "ILD-004", status: "progress", primaryDept: "HR" },
    });
    assert.equal(mgrProg.status, 200, `HR Manager progress failed: ${mgrProg.status} ${mgrProg.rawText}`);
    assert.equal(mgrProg.data.assignee, "ILD-004");
    assert.equal(mgrProg.data.status, "progress");

    const mgrPause = await api(`/api/portal/tickets/${anonCode}`, {
      method: "PATCH",
      cookie: cookies["ILD-003"],
      body: { status: "waiting", slaPaused: true, pauseReason: "Xác minh nội bộ" },
    });
    assert.equal(mgrPause.status, 200);
    assert.equal(mgrPause.data.slaPaused, true);

    const mgrClose = await api(`/api/portal/tickets/${anonCode}`, {
      method: "PATCH",
      cookie: cookies["ILD-003"],
      body: { status: "done", slaPaused: false },
    });
    assert.equal(mgrClose.status, 200);
    assert.equal(mgrClose.data.status, "done");

    // Sensitive roles (ILD-003, ILD-004) CANNOT submit CSAT rating -> 403 FORBIDDEN
    for (const reviewer of ["ILD-003", "ILD-004"]) {
      const staffRate = await api(`/api/portal/tickets/${anonCode}`, {
        method: "PATCH",
        cookie: cookies[reviewer],
        body: { rating: 5 },
      });
      assert.equal(staffRate.status, 403, `${reviewer} must get 403 on anonymous CSAT`);
      assert.equal(staffRate.data?.code, "FORBIDDEN");
    }

    // A lookup key cannot authorize ratings.
    const wrongOwnerRate = await api(`/api/portal/tickets/${anonCode}`, {
      method: "PATCH",
      cookie: cookies["ILD-007"],
      body: { rating: 4, lookupKey },
    });
    assert.equal(wrongOwnerRate.status, 403, "Non-owner engineer with lookupCode must get 403 on CSAT");
    assert.equal(wrongOwnerRate.data?.code, "FORBIDDEN");

    // The authenticated owner can request a replacement capability after losing the original.
    const reissued = await api(`/api/portal/tickets/${anonCode}/lookup-key`, {
      method: "POST", cookie: cookies["ILD-001"], body: {},
    });
    assert.equal(reissued.status, 200, `Owner key reissue failed: ${reissued.status} ${reissued.rawText}`);
    assert.match(reissued.data.lookupKey, /^[A-Za-z0-9_-]{43}$/u);
    assert.notEqual(reissued.data.lookupKey, lookupKey, "Reissue must rotate the lookup key");
    const oldKeyAfterReissue = await api(`/api/portal/tickets/${anonCode}/lookup`, {
      method: "POST", cookie: cookies["ILD-007"], body: { lookupKey },
    });
    assert.equal(oldKeyAfterReissue.status, 403, "Reissue must revoke the previous key");
    const reissuedKeyRead = await api(`/api/portal/tickets/${anonCode}/lookup`, {
      method: "POST", cookie: cookies["ILD-007"], body: { lookupKey: reissued.data.lookupKey },
    });
    assert.equal(reissuedKeyRead.status, 200);

    // The authenticated owner can submit owner CSAT without using the bearer key.
    const ownerRate = await api(`/api/portal/tickets/${anonCode}`, {
      method: "PATCH",
      cookie: cookies["ILD-001"],
      body: { rating: 4 },
    });
    assert.equal(ownerRate.status, 200, `Anonymous owner CSAT failed: ${ownerRate.status} ${ownerRate.rawText}`);
    assert.equal(ownerRate.data.rating, 4);

    // Audit log check: TICKET_UPDATED, TICKET_CLOSED, TICKET_RATED recorded with ZERO anonymous leak
    const auditRes = await api("/api/portal/admin/audit", { cookie: cookies["ILD-003"] });
    assert.equal(auditRes.status, 200);
    const logs = asArray(auditRes.data, ["auditLogs", "logs", "items"]);
    const anonLogs = logs.filter((e) => e.target === anonCode || e.target === anonId);
    assert.ok(anonLogs.some((e) => e.action === "TICKET_UPDATED"), "Missing TICKET_UPDATED audit for anonymous ticket");
    assert.ok(anonLogs.some((e) => e.action === "TICKET_CLOSED"), "Missing TICKET_CLOSED audit for anonymous ticket");
    const ratedEvent = anonLogs.find((e) => e.action === "TICKET_RATED");
    assert.ok(ratedEvent, "Missing TICKET_RATED audit for anonymous ticket");
    assert.equal(ratedEvent.actorId, "ANONYMOUS", "Anonymous TICKET_RATED must mask actorId as ANONYMOUS");

    const serializedAnonLogs = JSON.stringify(anonLogs);
    assert.ok(!serializedAnonLogs.includes("ILD-001"), "Anonymous ticket audit logs must NEVER leak owner userId");
    assert.ok(!serializedAnonLogs.includes(secretTitle), "Anonymous ticket audit logs must NEVER leak title");
    assert.ok(!serializedAnonLogs.includes(secretBody), "Anonymous ticket audit logs must NEVER leak body");
    assert.ok(!serializedAnonLogs.includes(secretReply), "Anonymous ticket audit logs must NEVER leak reply text");
  });
});
