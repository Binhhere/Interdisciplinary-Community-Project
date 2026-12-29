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
        PORTAL_DATA_DIR: tempDir,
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
    const stateFilePath = path.join(tempDir, "portal-state.json");
    const persistedRaw = await fs.readFile(stateFilePath, "utf8");
    const persisted = JSON.parse(persistedRaw);
    const persistedIds = new Set((persisted.tickets || []).map((t) => t.id));
    for (const id of createdIds) {
      assert.ok(persistedIds.has(id), `Persisted portal-state.json missing ticket ${id}`);
    }
    const dirEntries = await fs.readdir(tempDir);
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
});
