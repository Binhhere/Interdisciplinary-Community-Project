/**
 * Server-side persistent store with serialized write queue, atomic file rename,
 * application-level RBAC projection, 4-path Dual-Control, and explicit state machines.
 *
 * Boundary rule (*.server.mjs): Node.js server only — never bundled into browser HTML.
 * Persistence note: set PORTAL_DATA_DIR to a mounted volume (e.g. /data on Railway)
 * or replace with PostgreSQL in production so redeploys do not reset ephemeral files.
 */

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { canSetPortalPassword, createPortalCredential, verifyPortalCredential } from "./portal-credentials.server.mjs";

export const SESSION_TTL_SECONDS = 8 * 60 * 60;
const MAX_SESSIONS_PER_USER = 10;

function sessionDigest(token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return crypto.createHash("sha256").update(token).digest("hex");
}

function findLoginUser(state, identifier) {
  if (typeof identifier !== "string" || identifier.length > 100) return null;
  const lower = identifier.trim().toLowerCase();
  if (!lower) return null;
  return state.users.find((u) => u.id.toLowerCase() === lower || u.username.toLowerCase() === lower) || null;
}

function revokeUserSessions(state, user) {
  user.authEpoch = crypto.randomUUID();
  state.authSessions = (state.authSessions || []).filter((entry) => entry.userId !== user.id);
}

function resetUserCredential(state, user) {
  delete user.credential;
  user.mustChange = true;
  revokeUserSessions(state, user);
}

export const SENSITIVE_ROLES = new Set(["HR_MANAGER", "GENERAL_DIRECTOR"]);
export const AUDIT_VIEWER_ROLES = new Set(["SUPER_ADMIN", "HR_MANAGER", "GENERAL_DIRECTOR"]);
export const HR_STAFF_ROLES = new Set(["HR_HANDLER", "HR_MANAGER", "GENERAL_DIRECTOR"]);
export const VALID_ROLES = new Set([
  "EMPLOYEE_FACTORY",
  "ENGINEER",
  "HR_HANDLER",
  "HR_MANAGER",
  "GENERAL_DIRECTOR",
  "DEPT_MANAGER",
  "DIGITAL_ADMIN",
  "SUPER_ADMIN",
]);

export const HR_CHAT_TRANSITIONS = Object.freeze({
  open: new Set(["escalated", "closed"]),
  escalated: new Set([]),
  closed: new Set([]),
});

export const TICKET_TRANSITIONS = Object.freeze({
  new: new Set(["assigned", "progress"]),
  assigned: new Set(["progress", "waiting", "done"]),
  progress: new Set(["waiting", "done"]),
  waiting: new Set(["progress", "done"]),
  done: new Set([]),
});

export const DEFAULT_SYSTEM_CONFIG = Object.freeze({
  features: {
    enableLiveHrChat: true,
    enableNewsCcBcc: true,
    enableCardCcBcc: true,
    enableTicketCc: false,
    enableAiPersonalization: true,
    enableRestLock: true,
  },
  sla: {
    standardWorkDays: 7,
    maxCalendarDays: 15,
    autoCloseDays: 3,
  },
  security: {
    minPasswordLength: 8,
    requireComplexPassword: true,
    sessionTimeoutHours: 8,
    gdprRetentionMonths: 24,
    dualControlRequired: true,
    threatModelNotice:
      "RBAC và Dual-Control thực thi ở tầng ứng dụng (API & giao diện). Khi triển khai vận hành thực tế, doanh nghiệp cần kết hợp mã hóa toàn đĩa, KMS và phân tách quyền truy cập hệ điều hành/máy chủ.",
  },
  storage: {
    maxImageMb: 8,
    maxPdfMb: 10,
    storageQuotaGb: 100,
    mode: "cloud_payg",
  },
  company: {
    name: "Công ty TNHH Cà phê iLD Việt Nam",
    hrPhone: "0274 3589 110",
    hrEmail: "hr@ildcoffee.vn",
    hrHours: "08:00 - 17:00 (Thứ 2 - Thứ 6)",
    maintenanceBanner: "",
  },
  ai: {
    preferredProvider: "gemini",
    azureDeployment: "gpt-6-luna",
    azureDataZone: "EU Data Zone",
    geminiModel: "gemini-3.5-flash-lite",
    tauCosineReject: 0.65,
    rateLimitPerMin: 20,
    freeTierPolicyNotice:
      "Gói Gemini miễn phí chỉ dùng cho dữ liệu giả lập/văn bản công khai. Vận hành dữ liệu thật bắt buộc dùng gói trả phí có DPA (Azure OpenAI trong tenant iLD hoặc Vertex AI trả phí).",
    roleDefaultStyles: {
      GENERAL_DIRECTOR: { length: "short", tone: "direct", format: "bullets" },
      HR_MANAGER: { length: "detailed", tone: "formal", format: "bullets" },
      HR_HANDLER: { length: "detailed", tone: "formal", format: "bullets" },
      SUPER_ADMIN: { length: "balanced", tone: "direct", format: "bullets" },
      DEPT_MANAGER: { length: "balanced", tone: "direct", format: "bullets" },
      EMPLOYEE_FACTORY: { length: "balanced", tone: "friendly", format: "bullets" },
      ENGINEER: { length: "balanced", tone: "friendly", format: "bullets" },
      DIGITAL_ADMIN: { length: "balanced", tone: "friendly", format: "bullets" },
    },
  },
});

function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

function nowIso() {
  return new Date().toISOString();
}

function todayIso() {
  return nowIso().slice(0, 10);
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function makeId(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export class StoreError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function createInitialServerState() {
  return {
    schemaVersion: 2,
    users: [
      { id: "ILD-001", username: "anh.a", email: "anh.a@ildcoffee.vn", name: "Anh A", role: "EMPLOYEE_FACTORY", department: "Sấy lạnh", locked: false, mustChange: false },
      { id: "ILD-002", username: "chi.b", email: "chi.b@ildcoffee.vn", name: "Chị B", role: "HR_HANDLER", department: "Nhân sự", locked: false, mustChange: false },
      { id: "ILD-003", username: "chi.c", email: "chi.c@ildcoffee.vn", name: "Chị C", role: "HR_MANAGER", department: "Nhân sự", locked: false, mustChange: false },
      { id: "ILD-004", username: "anh.d", email: "anh.d@ildcoffee.vn", name: "Anh D", role: "GENERAL_DIRECTOR", department: "Ban Giám đốc", locked: false, mustChange: false },
      { id: "ILD-005", username: "linh.pn", email: "linh.pn@ildcoffee.vn", name: "Phạm Ngọc Linh", role: "DIGITAL_ADMIN", department: "Truyền thông", locked: false, mustChange: false },
      { id: "ILD-006", username: "hoang.nm", email: "hoang.nm@ildcoffee.vn", name: "Nguyễn Minh Hoàng", role: "DEPT_MANAGER", department: "Sản xuất", locked: false, mustChange: false },
      { id: "ILD-007", username: "minh.lh", email: "minh.lh@ildcoffee.vn", name: "Lê Hoàng Minh", role: "ENGINEER", department: "Kỹ thuật", locked: false, mustChange: true },
      { id: "ILD-008", username: "it.nm", email: "it.nm@ildcoffee.vn", name: "Nguyễn Nhật Minh", role: "SUPER_ADMIN", department: "IT", locked: false, mustChange: false },
    ],
    systemConfig: clone(DEFAULT_SYSTEM_CONFIG),
    hrPresence: {
      online: true,
      updatedBy: "ILD-002",
      updatedAt: "2026-11-02T08:00:00.000Z",
      hoursLabel: "08:00 - 17:00",
    },
    tickets: [
      {
        id: "T-SRV-001",
        code: "HR-0501",
        creator: "ILD-001",
        ticketType: "request",
        serviceType: "payroll",
        title: "Đối chiếu giờ làm thêm tháng 10",
        body: "Nhờ HR kiểm tra giúp 4 giờ làm thêm ngày 22/10 tại phân xưởng sấy lạnh.",
        anonymous: false,
        status: "progress",
        priority: "normal",
        assignee: "ILD-002",
        primaryDept: "HR",
        supportingDepts: [],
        routingNote: "",
        slaPaused: false,
        pauseReason: "",
        pauses: [],
        closeRequested: false,
        closureRequestedAt: null,
        closedAt: null,
        received: true,
        receivedAt: "2026-10-30T09:30:00.000Z",
        receivedBy: "ILD-002",
        rating: null,
        ratingComment: "",
        ratedAt: null,
        cc: [],
        source: "portal",
        createdAt: "2026-10-30T09:15:00.000Z",
        updatedAt: "2026-10-31T10:00:00.000Z",
        messages: [
          { id: "TM-1", senderId: "ILD-002", senderRole: "HR_HANDLER", text: "HR đã tiếp nhận và đang đối chiếu bảng công.", createdAt: "2026-10-31T10:00:00.000Z" },
        ],
      },
      {
        id: "T-SRV-002",
        code: "HR-0502",
        creator: null,
        lookupOwnerId: "ILD-001",
        ticketType: "report",
        serviceType: "report",
        title: "Phản ánh bảo mật Quy tắc ứng xử",
        body: "Đề nghị Trưởng phòng Nhân sự và Tổng Giám đốc rà soát nội dung ứng xử tại phân xưởng.",
        anonymous: true,
        status: "assigned",
        priority: null,
        assignee: "ILD-003",
        primaryDept: "HR",
        supportingDepts: [],
        routingNote: "",
        slaPaused: false,
        pauseReason: "",
        pauses: [],
        closeRequested: false,
        closureRequestedAt: null,
        closedAt: null,
        received: true,
        receivedAt: "2026-11-01T14:30:00.000Z",
        receivedBy: "ILD-003",
        rating: null,
        ratingComment: "",
        ratedAt: null,
        cc: [],
        source: "portal",
        createdAt: "2026-11-01T14:20:00.000Z",
        updatedAt: "2026-11-01T15:00:00.000Z",
        messages: [],
      },
    ],
    hrLiveSessions: [
      {
        id: "HRC-001",
        convId: "CONV-ILD-001-1",
        userId: "ILD-001",
        anonymous: false,
        status: "open",
        linkedTicketCode: null,
        hrSeenFromMsgId: "HCM-3",
        createdAt: "2026-11-02T08:30:00.000Z",
        updatedAt: "2026-11-02T08:36:00.000Z",
        rating: null,
        messages: [
          { id: "HCM-1", senderType: "user", senderId: "ILD-001", text: "[LỊCH SỬ CŨ RIÊNG TƯ] Nếu tôi muốn chuyển bộ phận thì hỏi ai?", createdAt: "2026-11-02T08:10:00.000Z" },
          { id: "HCM-2", senderType: "bot", senderId: "crema", text: "Crema chỉ hỗ trợ quy định chung, bạn có thể liên hệ phòng Nhân sự.", createdAt: "2026-11-02T08:10:05.000Z" },
          { id: "HCM-3", senderType: "user", senderId: "ILD-001", text: "Nhờ HR kiểm tra phụ cấp độc hại tháng 10 của tôi chưa thấy hiện trên phiếu.", createdAt: "2026-11-02T08:35:00.000Z" },
          { id: "HCM-4", senderType: "bot", senderId: "crema", text: "Nội dung này thuộc hồ sơ cá nhân. Bạn có thể bấm Yêu cầu HR trả lời ngay bên dưới.", createdAt: "2026-11-02T08:35:04.000Z" },
          { id: "HCM-5", senderType: "divider", senderId: "system", text: "Đã kết nối Phòng Nhân sự. HR chỉ xem được nội dung từ câu hỏi này trở đi.", createdAt: "2026-11-02T08:36:00.000Z" },
        ],
      },
      {
        id: "HRC-002",
        convId: "CONV-ANON-002",
        userId: null,
        anonymous: true,
        status: "open",
        linkedTicketCode: null,
        hrSeenFromMsgId: "HCMA-2",
        createdAt: "2026-11-02T09:00:00.000Z",
        updatedAt: "2026-11-02T09:01:00.000Z",
        rating: null,
        messages: [
          { id: "HCMA-1", senderType: "user", senderId: null, text: "[RIÊNG TƯ CŨ] Quy định PPE khu vực sấy lạnh?", createdAt: "2026-11-02T08:50:00.000Z" },
          { id: "HCMA-2", senderType: "user", senderId: null, text: "Tôi muốn báo cáo ẩn danh một vi phạm Quy tắc ứng xử.", createdAt: "2026-11-02T09:00:00.000Z" },
          { id: "HCMA-3", senderType: "divider", senderId: "system", text: "Kênh bảo mật ẩn danh: Chỉ Trưởng phòng Nhân sự và Tổng Giám đốc được tiếp nhận.", createdAt: "2026-11-02T09:01:00.000Z" },
        ],
      },
    ],
    ccBccItems: {
      news: [
        {
          id: "N-SRV-001",
          title: "Thông báo diễn tập PCCC quý IV/2026",
          sender: "ILD-005",
          dept: "HSE",
          cc: ["ILD-006", "ILD-003"],
          bcc: ["ILD-004", "ILD-008"],
          createdAt: "2026-11-01T08:00:00.000Z",
        },
      ],
      cards: [
        {
          id: "C-SRV-001",
          sender: "ILD-001",
          recipient: "ILD-007",
          visibility: "private",
          message: "Cảm ơn bạn đã hỗ trợ xử lý sự cố cảm biến nhiệt sáng nay.",
          cc: ["ILD-006"],
          bcc: ["ILD-003", "ILD-002"],
          createdAt: "2026-11-02T07:45:00.000Z",
        },
      ],
      wishes: [
        {
          id: "W-SRV-001",
          sender: "ILD-002",
          recipient: "ILD-001",
          secret: false,
          message: "Chúc mừng sinh nhật sức khỏe và nhiều niềm vui.",
          cc: ["ILD-006"],
          bcc: ["ILD-003"],
          createdAt: "2026-11-02T08:00:00.000Z",
        },
      ],
    },
    aiProfiles: {},
    pendingApprovals: [],
    alerts: [],
    auditLogs: [
      {
        id: "AUD-0001",
        timestamp: "2026-11-02T08:00:00.000Z",
        actorId: "SYSTEM",
        actorRole: "SYSTEM",
        action: "STORE_INITIALIZED",
        target: "portal-state",
        outcome: "OK",
        summary: "Khởi tạo kho trạng thái máy chủ với kiểm soát RBAC và Dual-Control.",
      },
    ],
  };
}

export function createPortalStore({ dataDir, demoAuth = false }) {
  const inMemory = demoAuth && dataDir === null;
  const stateDir = inMemory ? null : path.resolve(dataDir);
  const stateFile = inMemory ? null : path.join(stateDir, "portal-state.json");
  let cachedState = null;
  let loadPromise = null;
  let writeQueue = Promise.resolve();

  async function ensureLoaded() {
    if (cachedState) return cachedState;
    if (loadPromise) return loadPromise;
    loadPromise = loadState().finally(() => { loadPromise = null; });
    return loadPromise;
  }

  async function loadState() {
    if (inMemory) {
      cachedState = createInitialServerState();
      return cachedState;
    }
    await fs.mkdir(stateDir, { recursive: true, mode: 0o700 });
    let state;
    try {
      const raw = await fs.readFile(stateFile, "utf8");
      state = JSON.parse(raw);
      if (!state || !Array.isArray(state.users)) throw new Error("Invalid portal state");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      state = createInitialServerState();
      await persistLocked(state);
    }
    cachedState = state;
    return cachedState;
  }

  async function persistLocked(stateObj) {
    if (inMemory) return;
    await fs.mkdir(stateDir, { recursive: true });
    const tmpFile = `${stateFile}.${process.pid}.${Date.now()}.${crypto.randomBytes(3).toString("hex")}.tmp`;
    const serialized = JSON.stringify(stateObj, null, 2);
    await fs.writeFile(tmpFile, serialized, { encoding: "utf8", mode: 0o600 });
    let lastErr = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        await fs.rename(tmpFile, stateFile);
        return;
      } catch (err) {
        lastErr = err;
        const code = err?.code;
        if (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES") {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 15 * (attempt + 1)));
      }
    }
    try {
      await fs.unlink(tmpFile);
    } catch {
      // ignore cleanup error
    }
    throw lastErr;
  }

  function nextTicketCode(state) {
    let n = 510 + state.tickets.length;
    while (state.tickets.some((t) => t.code === `HR-${String(n).padStart(4, "0")}`)) n++;
    return `HR-${String(n).padStart(4, "0")}`;
  }

  function runSerialized(mutator) {
    const task = writeQueue.then(async () => {
      const currentState = await ensureLoaded();
      const nextState = clone(currentState);
      const result = await mutator(nextState);
      await persistLocked(nextState);
      cachedState = nextState;
      return result;
    });
    // Keep queue alive even if one operation rejects
    writeQueue = task.then(
      () => undefined,
      () => undefined
    );
    return task;
  }

  function appendAudit(state, { actorId, actorRole, action, target, outcome = "OK", summary = "" }) {
    state.auditLogs.push({
      id: makeId("AUD"),
      timestamp: nowIso(),
      actorId: actorId || "ANONYMOUS",
      actorRole: actorRole || "GUEST",
      action,
      target: String(target || ""),
      outcome,
      summary: String(summary || "").slice(0, 240),
    });
    if (state.auditLogs.length > 2000) {
      state.auditLogs.splice(0, state.auditLogs.length - 2000);
    }
  }

  function notifySensitiveReviewers(state, summary, approvalId) {
    for (const user of state.users) {
      if (SENSITIVE_ROLES.has(user.role) && !user.locked) {
        state.alerts.unshift({
          id: makeId("ALR"),
          to: user.id,
          type: "dual_control",
          approvalId,
          summary,
          createdAt: nowIso(),
          read: false,
        });
      }
    }
    if (state.alerts.length > 200) state.alerts.length = 200;
  }

  function sanitizeUser(u) {
    return {
      id: u.id,
      username: u.username,
      email: u.email || "",
      name: u.name,
      role: u.role,
      department: u.department || "",
      locked: !!u.locked,
      mustChange: !!u.mustChange,
    };
  }

  function findActiveSession(state, digest) {
    if (!digest) return null;
    const entry = (state.authSessions || []).find((candidate) => candidate.digest === digest);
    if (!entry || entry.expiresAt <= Date.now() || entry.demoAuth !== demoAuth) return null;
    const user = state.users.find((candidate) => candidate.id === entry.userId);
    if (!user || user.locked || !VALID_ROLES.has(user.role) || user.role !== entry.role ||
        (user.authEpoch || null) !== entry.authEpoch || (!demoAuth && !user.credential)) return null;
    return { user, sharedDevice: entry.sharedDevice === true };
  }

  function projectTicketOutput(ticket) {
    const copy = clone(ticket);
    delete copy.lookupOwnerId;
    delete copy.lookupKeyDigest;
    if (copy.anonymous) copy.creator = null;
    copy.slaPaused = Boolean(copy.slaPaused);
    copy.pauseReason = typeof copy.pauseReason === "string" ? copy.pauseReason : "";
    copy.pauses = Array.isArray(copy.pauses) ? copy.pauses : [];
    copy.closeRequested = Boolean(copy.closeRequested);
    copy.closureRequestedAt = copy.closureRequestedAt || null;
    copy.closedAt = copy.closedAt || null;
    copy.routingNote = typeof copy.routingNote === "string" ? copy.routingNote : "";
    copy.supportingDepts = Array.isArray(copy.supportingDepts) ? copy.supportingDepts : [];
    copy.received = copy.received !== undefined ? Boolean(copy.received) : copy.status !== "new";
    copy.receivedAt = copy.receivedAt || null;
    copy.receivedBy = copy.receivedBy || null;
    copy.rating = copy.rating ?? null;
    copy.ratingComment = typeof copy.ratingComment === "string" ? copy.ratingComment : "";
    copy.ratedAt = copy.ratedAt || null;
    copy.cc = copy.anonymous ? [] : (Array.isArray(copy.cc) ? copy.cc : []);
    copy.messages = Array.isArray(copy.messages) ? copy.messages : [];
    if (copy.anonymous) {
      for (const message of copy.messages) {
        if (!message.senderId || message.senderId === ticket.lookupOwnerId || message.senderRole === "ANONYMOUS") {
          message.senderId = null;
          message.senderRole = "ANONYMOUS";
        }
      }
    }
    return copy;
  }

  function findTicket(state, idOrCode) {
    const raw = String(idOrCode || "").trim();
    if (!raw) return null;
    const upper = raw.toUpperCase();
    return state.tickets.find((t) => t.id === raw || t.code === upper) || null;
  }

  function isAnonymousTicketOwner(ticket, session) {
    return Boolean(ticket?.anonymous && ticket.lookupOwnerId && ticket.lookupOwnerId === session?.userId);
  }

  function digestLookupKey(lookupKey) {
    return crypto.createHash("sha256").update(lookupKey).digest();
  }

  function issueTicketLookupKey(ticket) {
    const lookupKey = crypto.randomBytes(32).toString("base64url");
    ticket.lookupKeyDigest = digestLookupKey(lookupKey).toString("hex");
    return lookupKey;
  }

  function matchesTicketLookupKey(ticket, lookupKey) {
    if (!ticket?.anonymous || typeof lookupKey !== "string" || !/^[\w-]{43}$/.test(lookupKey)) return false;
    if (!/^[a-f0-9]{64}$/.test(ticket.lookupKeyDigest || "")) return false;
    return crypto.timingSafeEqual(digestLookupKey(lookupKey), Buffer.from(ticket.lookupKeyDigest, "hex"));
  }

  function projectAnonymousRequesterTicket(ticket, viewerScope) {
    const output = projectTicketOutput(ticket);
    const fields = [
      "id", "code", "title", "body", "anonymous", "creator", "ticketType", "serviceType", "status",
      "slaPaused", "closeRequested", "closureRequestedAt", "closedAt", "received", "receivedAt",
      "rating", "ratingComment", "ratedAt", "createdAt", "updatedAt",
    ];
    const projected = Object.fromEntries(fields.map((field) => [field, output[field]]));
    if (ticket.linkedChatId && projected.title === `Chuyển tiếp từ Chat HR (${ticket.linkedChatId})`) {
      projected.title = "Chuyển tiếp từ Chat HR";
    }
    return {
      ...projected,
      assignee: null,
      receivedBy: null,
      pauses: output.pauses.map(({ from, to }) => ({ from, to })),
      messages: output.messages.map(({ id, senderId, senderRole, text, createdAt }) => ({ id, senderId, senderRole, text, createdAt })),
      viewerScope,
    };
  }

  function projectTicketForSession(ticket, session, { includeAnonymousOwner = false } = {}) {
    if (!ticket || !session) return null;
    if (ticket.anonymous) {
      const isOwner = includeAnonymousOwner && isAnonymousTicketOwner(ticket, session);
      if (!isOwner && !SENSITIVE_ROLES.has(session.role)) return null;
      return isOwner ? projectAnonymousRequesterTicket(ticket, "owner") : projectTicketOutput(ticket);
    }
    const isOwner = ticket.creator === session.userId;
    const isHr = HR_STAFF_ROLES.has(session.role);
    const isCc = Array.isArray(ticket.cc) && ticket.cc.includes(session.userId);
    if (!isOwner && !isHr && !isCc) return null;
    return projectTicketOutput(ticket);
  }

  function sliceHrVisibleMessages(sessionObj) {
    const msgs = Array.isArray(sessionObj.messages) ? sessionObj.messages : [];
    const anchorId = sessionObj.hrSeenFromMsgId;
    if (!anchorId) return [];
    const startIdx = msgs.findIndex((m) => m.id === anchorId);
    if (startIdx < 0) return [];
    return clone(msgs.slice(startIdx));
  }

  function projectHrChatForSession(chat, session) {
    if (!chat || !session) return null;
    const isOwner = Boolean(chat.userId) && chat.userId === session.userId;
    const isConfidential = SENSITIVE_ROLES.has(session.role);
    const isHrStaff = HR_STAFF_ROLES.has(session.role);

    if (chat.anonymous) {
      if (isOwner) {
        return { ...clone(chat), viewerScope: "owner" };
      }
      if (!isConfidential) return null;
      return {
        ...clone(chat),
        userId: null,
        messages: sliceHrVisibleMessages(chat),
        viewerScope: "confidential_hr",
        priorBotHistoryHidden: true,
      };
    }

    if (isOwner) {
      return { ...clone(chat), viewerScope: "owner" };
    }
    if (isHrStaff) {
      return {
        ...clone(chat),
        messages: sliceHrVisibleMessages(chat),
        viewerScope: "hr",
        priorBotHistoryHidden: true,
      };
    }
    return null;
  }

  function projectCcBccItem(item, session) {
    if (!item || !session) return null;
    const isSender = item.sender === session.userId;
    const isReviewer = SENSITIVE_ROLES.has(session.role);
    const isRecipient = item.recipient === session.userId;
    const isCc = Array.isArray(item.cc) && item.cc.includes(session.userId);
    const isBcc = Array.isArray(item.bcc) && item.bcc.includes(session.userId);

    // For private cards/wishes or secret wishes, restrict visibility strictly to participants or reviewers
    if (item.secret && !isSender && !isRecipient && !isReviewer) {
      return null;
    }
    if (item.visibility === "private" && !isSender && !isRecipient && !isCc && !isBcc && !isReviewer) {
      return null;
    }

    const out = clone(item);
    if (!isSender && !isReviewer) {
      delete out.bcc;
      out.viewerIsBcc = isBcc;
    } else {
      out.viewerIsBcc = isBcc;
    }
    return out;
  }

  function getUserAiProfile(state, session) {
    const existing = state.aiProfiles[session.userId];
    const roleDefault =
      state.systemConfig.ai?.roleDefaultStyles?.[session.role] || {
        length: "balanced",
        tone: "friendly",
        format: "bullets",
      };
    if (!existing) {
      return {
        length: roleDefault.length,
        tone: "auto",
        stylePreset: null,
        format: roleDefault.format,
        customInstructions: "",
        memories: [],
        resolvedDefault: roleDefault,
      };
    }
    return { ...clone(existing), stylePreset: existing.stylePreset || "custom", resolvedDefault: roleDefault };
  }

  return {
    stateFile,

    async getUserByIdentifier(identifier) {
      const state = await ensureLoaded();
      const user = findLoginUser(state, identifier);
      return user ? sanitizeUser(user) : null;
    },

    async getSession(token) {
      const state = await ensureLoaded();
      const active = findActiveSession(state, sessionDigest(token));
      if (!active) return null;
      const { user, sharedDevice } = active;
      return { userId: user.id, username: user.username, role: user.role, sharedDevice };
    },

    async login(identifier, password, previousToken, sharedDevice = false) {
      const state = await ensureLoaded();
      const candidate = findLoginUser(state, identifier);
      const checkedEpoch = candidate?.authEpoch;
      const verified = demoAuth || await verifyPortalCredential(password, candidate?.credential);
      return runSerialized((live) => {
        const user = findLoginUser(live, identifier);
        const allowed = verified && user && user.id === candidate?.id && user.authEpoch === checkedEpoch &&
          !user.locked && VALID_ROLES.has(user.role) && (demoAuth || user.credential);
        appendAudit(live, {
          actorId: allowed ? user.id : "UNKNOWN",
          actorRole: allowed ? user.role : "GUEST",
          action: allowed ? "AUTH_LOGIN" : "AUTH_LOGIN_DENIED",
          target: allowed ? user.id : "session",
          outcome: allowed ? "OK" : "DENIED",
          summary: allowed ? "Đăng nhập thành công." : "Thông tin xác thực không hợp lệ.",
        });
        if (!allowed) return null;

        const token = crypto.randomBytes(32).toString("base64url");
        const previousDigest = sessionDigest(previousToken);
        const now = Date.now();
        let ownSessions = 0;
        const sessions = (live.authSessions || []).filter((entry) => {
          if (entry.expiresAt <= now || entry.digest === previousDigest) return false;
          return entry.userId !== user.id || ++ownSessions < MAX_SESSIONS_PER_USER;
        });
        live.authSessions = [{
          digest: sessionDigest(token),
          userId: user.id,
          role: user.role,
          authEpoch: user.authEpoch || null,
          expiresAt: now + SESSION_TTL_SECONDS * 1000,
          demoAuth,
          sharedDevice,
        }, ...sessions];
        return { token, userId: user.id, username: user.username, role: user.role };
      });
    },

    async logout(token) {
      const digest = sessionDigest(token);
      if (!digest) return;
      return runSerialized((state) => {
        state.authSessions = (state.authSessions || []).filter((entry) => entry.digest !== digest);
      });
    },

    async provisionCredential(identifier, password) {
      if (demoAuth) throw new StoreError(400, "DEMO_AUTH", "Kho bản demo không dùng mật khẩu cá nhân.");
      if (!canSetPortalPassword(password)) {
        throw new StoreError(400, "INVALID_PASSWORD", "Mật khẩu cần ít nhất 15 ký tự và tối đa 256 byte.");
      }
      const credential = await createPortalCredential(password);
      return runSerialized((state) => {
        const user = findLoginUser(state, identifier);
        if (!user) throw new StoreError(404, "UNKNOWN_ACCOUNT", "Không tìm thấy tài khoản.");
        if (user.credential) throw new StoreError(409, "RESET_REQUIRED", "Tài khoản đã có mật khẩu. Hãy hoàn tất quy trình đặt lại trước khi cấp lại.");
        user.credential = credential;
        user.mustChange = false;
        revokeUserSessions(state, user);
        appendAudit(state, {
          actorId: "SYSTEM",
          actorRole: "SYSTEM",
          action: "AUTH_CREDENTIAL_PROVISIONED",
          target: user.id,
          summary: "Đã cấp mật khẩu cá nhân.",
        });
        return sanitizeUser(user);
      });
    },

    async changePassword(token, currentPassword, nextPassword) {
      if (!canSetPortalPassword(nextPassword) || currentPassword === nextPassword) {
        throw new StoreError(400, "INVALID_PASSWORD", "Mật khẩu mới cần khác mật khẩu hiện tại, có ít nhất 15 ký tự và tối đa 256 byte.");
      }
      const digest = sessionDigest(token);
      const state = await ensureLoaded();
      const user = findActiveSession(state, digest)?.user;
      if (demoAuth || !user) throw new StoreError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ.");
      const currentCredential = user.credential;
      const checkedEpoch = user.authEpoch || null;
      const checkedCredential = JSON.stringify(currentCredential);
      if (!await verifyPortalCredential(currentPassword, currentCredential)) {
        throw new StoreError(401, "INVALID_CREDENTIALS", "Mật khẩu hiện tại chưa đúng.");
      }
      const credential = await createPortalCredential(nextPassword);
      return runSerialized((live) => {
        const target = findActiveSession(live, digest)?.user;
        if (!target || (target.authEpoch || null) !== checkedEpoch ||
            JSON.stringify(target.credential) !== checkedCredential) {
          throw new StoreError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ.");
        }
        target.credential = credential;
        target.mustChange = false;
        revokeUserSessions(live, target);
        appendAudit(live, {
          actorId: target.id,
          actorRole: target.role,
          action: "AUTH_PASSWORD_CHANGED",
          target: target.id,
          summary: "Đã đổi mật khẩu cá nhân.",
        });
      });
    },

    async projectStateForSession(session) {
      const state = await ensureLoaded();
      if (!session) throw new StoreError(401, "UNAUTHORIZED", "Chưa đăng nhập.");
      const isAuditViewer = AUDIT_VIEWER_ROLES.has(session.role);
      return {
        me: sanitizeUser(state.users.find((u) => u.id === session.userId) || { id: session.userId, username: session.username, role: session.role, name: session.username }),
        users: state.users.map(sanitizeUser),
        systemConfig: clone(state.systemConfig),
        hrPresence: clone(state.hrPresence),
        tickets: state.tickets.map((t) => projectTicketForSession(t, session)).filter(Boolean),
        hrLiveSessions: state.hrLiveSessions.map((c) => projectHrChatForSession(c, session)).filter(Boolean),
        ccBccItems: {
          news: (state.ccBccItems.news || []).map((i) => projectCcBccItem(i, session)).filter(Boolean),
          cards: (state.ccBccItems.cards || []).map((i) => projectCcBccItem(i, session)).filter(Boolean),
          wishes: (state.ccBccItems.wishes || []).map((i) => projectCcBccItem(i, session)).filter(Boolean),
        },
        aiProfile: getUserAiProfile(state, session),
        alerts: state.alerts.filter((a) => a.to === session.userId),
        pendingApprovals: isAuditViewer ? clone(state.pendingApprovals) : [],
        auditLogs: isAuditViewer ? clone(state.auditLogs.slice(-200).reverse()) : [],
      };
    },

    async listTickets(session) {
      const state = await ensureLoaded();
      return state.tickets.map((t) => projectTicketForSession(t, session)).filter(Boolean);
    },

    async getTicket(session, ticketIdOrCode) {
      const state = await ensureLoaded();
      const target = findTicket(state, ticketIdOrCode);
      if (!target) throw new StoreError(404, "NOT_FOUND", "Không tìm thấy phiếu.");
      const projected = projectTicketForSession(target, session);
      if (!projected) throw new StoreError(403, "FORBIDDEN", "Bạn không có quyền truy cập phiếu này.");
      return projected;
    },

    async lookupTicket(session, ticketIdOrCode, lookupKey) {
      const state = await ensureLoaded();
      const ticket = findTicket(state, ticketIdOrCode);
      if (!matchesTicketLookupKey(ticket, lookupKey)) {
        throw new StoreError(403, "FORBIDDEN", "Mã phiếu hoặc khóa tra cứu không hợp lệ.");
      }
      const scope = isAnonymousTicketOwner(ticket, session) ? "owner" : "lookup";
      return projectAnonymousRequesterTicket(ticket, scope);
    },

    async reissueTicketLookupKey(session, ticketIdOrCode) {
      return runSerialized((state) => {
        const ticket = findTicket(state, ticketIdOrCode);
        if (!isAnonymousTicketOwner(ticket, session)) {
          throw new StoreError(403, "FORBIDDEN", "Chỉ người gửi phiếu mới có quyền cấp khóa tra cứu.");
        }
        return { lookupKey: issueTicketLookupKey(ticket) };
      });
    },

    async createTicket(session, body) {
      const title = String(body?.title || "").trim();
      const content = String(body?.body || "").trim();
      if (title.length < 3 || content.length < 5) {
        throw new StoreError(400, "INVALID_INPUT", "Tiêu đề và nội dung phiếu chưa đủ dài.");
      }
      const anonymous = Boolean(body?.anonymous);
      return runSerialized((state) => {
        const allowCc = !anonymous && Boolean(state.systemConfig.features?.enableTicketCc);
        const ccList = allowCc && Array.isArray(body?.cc)
          ? [...new Set(body.cc.map(String).filter((id) => state.users.some((u) => u.id === id && id !== session.userId)))]
          : [];
        const code = nextTicketCode(state);
        const createdTs = nowIso();
        const ticket = {
          id: makeId("T"),
          code,
          creator: anonymous ? null : session.userId,
          lookupOwnerId: anonymous ? session.userId : null,
          ticketType: anonymous ? "report" : String(body?.ticketType || "request"),
          serviceType: anonymous ? "report" : String(body?.serviceType || "payroll"),
          title: title.slice(0, 160),
          body: content.slice(0, 4000),
          anonymous,
          status: anonymous ? "assigned" : "new",
          priority: anonymous ? null : (body?.priority === "high" ? "high" : "normal"),
          assignee: anonymous ? "ILD-003" : null,
          primaryDept: String(body?.primaryDept || "HR"),
          supportingDepts: [],
          routingNote: "",
          slaPaused: false,
          pauseReason: "",
          pauses: [],
          closeRequested: false,
          closureRequestedAt: null,
          closedAt: null,
          received: anonymous,
          receivedAt: anonymous ? createdTs : null,
          receivedBy: anonymous ? "ILD-003" : null,
          rating: null,
          ratingComment: "",
          ratedAt: null,
          cc: ccList,
          source: String(body?.source || "portal"),
          createdAt: createdTs,
          updatedAt: createdTs,
          messages: [],
        };
        state.tickets.unshift(ticket);
        appendAudit(state, {
          actorId: anonymous ? "ANONYMOUS" : session.userId,
          actorRole: anonymous ? "ANONYMOUS" : session.role,
          action: anonymous ? "TICKET_ANONYMOUS_CREATED" : "TICKET_CREATED",
          target: code,
          summary: anonymous ? "Tạo phiếu bảo mật ẩn danh (nội dung được cô lập)." : `Tạo phiếu ${code}`,
        });
        const lookupKey = anonymous ? issueTicketLookupKey(ticket) : null;
        const output = projectTicketForSession(ticket, session, { includeAnonymousOwner: true });
        return lookupKey ? { ...output, lookupKey } : output;
      });
    },

    async updateTicket(session, idOrCode, body = {}) {
      const payload = body && typeof body === "object" && !Array.isArray(body) ? body : {};

      return runSerialized((state) => {
        const ticket = findTicket(state, idOrCode);
        if (!ticket) throw new StoreError(404, "NOT_FOUND", "Không tìm thấy phiếu.");

        const isSensitive = SENSITIVE_ROLES.has(session.role);
        const isHrStaff = HR_STAFF_ROLES.has(session.role);
        const canHandle = ticket.anonymous ? isSensitive : isHrStaff;
        const isNamedOwner = !ticket.anonymous && ticket.creator === session.userId;
        const isAnonOwner = isAnonymousTicketOwner(ticket, session);
        const isOwner = ticket.anonymous
          ? isAnonOwner
          : isNamedOwner && !(isHrStaff && ticket.assignee === session.userId);

        if (!canHandle && !isNamedOwner && !isAnonOwner) {
          throw new StoreError(403, "FORBIDDEN", "Bạn không có quyền truy cập phiếu này.");
        }

        const hasAssignee = Object.hasOwn(payload, "assignee") || Object.hasOwn(payload, "assign");
        const hasStatus = Object.hasOwn(payload, "status") && payload.status !== undefined;
        const hasCloseRequested = Object.hasOwn(payload, "closeRequested") || Object.hasOwn(payload, "requestClose");
        const hasSlaPaused = Object.hasOwn(payload, "slaPaused") && payload.slaPaused !== undefined;
        const hasPauseReason = Object.hasOwn(payload, "pauseReason") && payload.pauseReason !== undefined;
        const hasPrimaryDept = Object.hasOwn(payload, "primaryDept") && payload.primaryDept !== undefined;
        const hasSupportingDepts = Object.hasOwn(payload, "supportingDepts") && payload.supportingDepts !== undefined;
        const hasRoutingNote = Object.hasOwn(payload, "routingNote") && payload.routingNote !== undefined;
        const hasPriority = Object.hasOwn(payload, "priority") && payload.priority !== undefined;
        const hasReceived = Object.hasOwn(payload, "received") && payload.received !== undefined;
        const hasRating = Object.hasOwn(payload, "rating") && payload.rating !== undefined && payload.rating !== null;
        const hasRatingComment = Object.hasOwn(payload, "ratingComment") || Object.hasOwn(payload, "csatComment");

        const wantsHandlerFields =
          hasAssignee ||
          hasStatus ||
          hasCloseRequested ||
          hasSlaPaused ||
          hasPauseReason ||
          hasPrimaryDept ||
          hasSupportingDepts ||
          hasRoutingNote ||
          hasPriority ||
          hasReceived;

        // 1. Strict RBAC checks BEFORE state checks and mutations
        if (wantsHandlerFields && !canHandle) {
          throw new StoreError(403, "FORBIDDEN", "Bạn không có quyền cập nhật trạng thái hoặc điều phối phiếu này.");
        }
        if ((hasRating || hasRatingComment) && !isOwner) {
          throw new StoreError(403, "FORBIDDEN", "Chỉ người gửi phiếu mới có quyền đánh giá CSAT.");
        }
        if (!wantsHandlerFields && !hasRating) {
          if (ticket.status === "done") {
            throw new StoreError(409, "INVALID_TRANSITION", "Phiếu đã đóng và khóa vĩnh viễn.");
          }
          throw new StoreError(400, "INVALID_INPUT", "Không có trường cập nhật hợp lệ.");
        }

        // 2. Strict state & value validation BEFORE mutations (atomic on failure)
        if (ticket.status === "done" && wantsHandlerFields) {
          throw new StoreError(409, "INVALID_TRANSITION", "Phiếu đã đóng và khóa vĩnh viễn, không thể chỉnh sửa.");
        }

        let validatedAssignee = undefined;
        if (hasAssignee) {
          const rawAssignee = Object.hasOwn(payload, "assignee") ? payload.assignee : payload.assign;
          if (rawAssignee === null || rawAssignee === "") {
            validatedAssignee = null;
          } else {
            const targetId = String(rawAssignee).trim();
            const targetUser = state.users.find((u) => u.id === targetId);
            if (!targetUser) {
              throw new StoreError(400, "INVALID_ASSIGNEE", "Không tìm thấy nhân sự được phân công.");
            }
            if (ticket.anonymous && !SENSITIVE_ROLES.has(targetUser.role)) {
              throw new StoreError(
                403,
                "FORBIDDEN",
                "Phiếu ẩn danh chỉ được phân công cho Trưởng phòng Nhân sự hoặc Tổng Giám đốc."
              );
            }
            if (!ticket.anonymous && !HR_STAFF_ROLES.has(targetUser.role)) {
              throw new StoreError(400, "INVALID_ASSIGNEE", "Chỉ có thể phân công cho nhân sự thuộc phòng Nhân sự.");
            }
            validatedAssignee = targetUser.id;
          }
        }

        let nextStatus = null;
        if (hasStatus) {
          nextStatus = String(payload.status).trim();
          const allowedTargets = TICKET_TRANSITIONS[ticket.status] || new Set();
          if (!allowedTargets.has(nextStatus)) {
            throw new StoreError(
              409,
              "INVALID_TRANSITION",
              `Không thể chuyển trạng thái phiếu từ '${ticket.status}' sang '${nextStatus}'.`
            );
          }
        }

        let nextCloseRequested = undefined;
        if (hasCloseRequested) {
          const rawClose = Object.hasOwn(payload, "closeRequested") ? payload.closeRequested : payload.requestClose;
          if (typeof rawClose !== "boolean") {
            throw new StoreError(400, "INVALID_INPUT", "Trường 'closeRequested' phải là giá trị true hoặc false.");
          }
          nextCloseRequested = rawClose;
        }

        if (hasSlaPaused && typeof payload.slaPaused !== "boolean") {
          throw new StoreError(400, "INVALID_INPUT", "Trường 'slaPaused' phải là giá trị true hoặc false.");
        }

        let nextPrimaryDept = undefined;
        if (hasPrimaryDept) {
          const deptVal = String(payload.primaryDept).trim().slice(0, 40);
          if (!deptVal) {
            throw new StoreError(400, "INVALID_INPUT", "Đơn vị chủ trì không hợp lệ.");
          }
          nextPrimaryDept = deptVal;
        }

        let nextSupportingDepts = undefined;
        if (hasSupportingDepts) {
          if (!Array.isArray(payload.supportingDepts)) {
            throw new StoreError(400, "INVALID_INPUT", "Danh sách đơn vị phối hợp phải là mảng hợp lệ.");
          }
          const basePrimary = nextPrimaryDept || ticket.primaryDept || "HR";
          nextSupportingDepts = [...new Set(payload.supportingDepts.map((d) => String(d || "").trim().slice(0, 40)).filter((d) => d && d !== basePrimary))].slice(0, 10);
        }

        let nextPriority = undefined;
        if (hasPriority) {
          if (ticket.anonymous) {
            if (payload.priority !== null) {
              throw new StoreError(400, "INVALID_INPUT", "Phiếu ẩn danh không sử dụng mức ưu tiên.");
            }
            nextPriority = null;
          } else {
            const pVal = payload.priority === null ? null : String(payload.priority).trim();
            if (pVal !== null && pVal !== "normal" && pVal !== "high") {
              throw new StoreError(400, "INVALID_INPUT", "Mức ưu tiên chỉ chấp nhận 'normal' hoặc 'high'.");
            }
            nextPriority = pVal;
          }
        }

        let ratingVal = null;
        if (hasRating) {
          const rawRating = payload.rating;
          const parsed = typeof rawRating === "boolean" || rawRating === "" ? NaN : Number(rawRating);
          if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
            throw new StoreError(400, "INVALID_RATING", "Điểm đánh giá CSAT phải là số nguyên từ 1 đến 5.");
          }
          if (ticket.rating !== null && ticket.rating !== undefined) {
            throw new StoreError(409, "INVALID_TRANSITION", "Phiếu này đã được đánh giá CSAT trước đó.");
          }
          const effectiveStatus = nextStatus || ticket.status;
          const canRateNow =
            effectiveStatus === "waiting" ||
            effectiveStatus === "done" ||
            Boolean(ticket.closeRequested);
          if (!canRateNow) {
            throw new StoreError(
              409,
              "INVALID_TRANSITION",
              "Chỉ có thể gửi đánh giá CSAT khi phiếu đang chờ đóng/chờ phản hồi hoặc đã hoàn thành."
            );
          }
          ratingVal = parsed;
        }

        // 3. Apply validated mutations atomically
        const changedFields = [];
        let becameDone = false;
        let ratedNow = false;
        ticket.pauses = Array.isArray(ticket.pauses) ? ticket.pauses : [];

        const closeOpenPauses = () => {
          const today = todayIso();
          for (const p of ticket.pauses) {
            if (p && !p.to) p.to = today;
          }
        };
        const ensureOpenPause = () => {
          if (!ticket.pauses.some((p) => p && !p.to)) {
            ticket.pauses.push({ from: todayIso(), to: null });
          }
        };

        if (hasAssignee) {
          ticket.assignee = validatedAssignee;
          changedFields.push("assignee");
        }
        if (hasPrimaryDept) {
          ticket.primaryDept = nextPrimaryDept;
          changedFields.push("primaryDept");
        }
        if (hasSupportingDepts) {
          ticket.supportingDepts = nextSupportingDepts;
          changedFields.push("supportingDepts");
        }
        if (hasRoutingNote) {
          ticket.routingNote = String(payload.routingNote || "").trim().slice(0, 1000);
          changedFields.push("routingNote");
        }
        if (hasPriority) {
          ticket.priority = nextPriority;
          changedFields.push("priority");
        }
        if (hasReceived) {
          ticket.received = Boolean(payload.received);
          if (ticket.received) {
            ticket.receivedAt = ticket.receivedAt || nowIso();
            ticket.receivedBy = ticket.receivedBy || session.userId;
          }
          changedFields.push("received");
        }

        if (hasStatus) {
          const prevStatus = ticket.status;
          ticket.status = nextStatus;
          changedFields.push("status");
          if (nextStatus !== "new" && !ticket.received) {
            ticket.received = true;
            ticket.receivedAt = ticket.receivedAt || nowIso();
            ticket.receivedBy = ticket.receivedBy || session.userId;
          }
          if (nextStatus === "waiting" && !hasSlaPaused) {
            ticket.slaPaused = true;
            ensureOpenPause();
          } else if (prevStatus === "waiting" && nextStatus !== "waiting" && !hasSlaPaused) {
            ticket.slaPaused = false;
            closeOpenPauses();
            if (!hasPauseReason) ticket.pauseReason = "";
          }
          if (nextStatus === "done") {
            becameDone = true;
            ticket.slaPaused = false;
            ticket.closeRequested = false;
            ticket.closedAt = nowIso();
            closeOpenPauses();
          }
        }

        if (hasSlaPaused && ticket.status !== "done") {
          ticket.slaPaused = payload.slaPaused;
          changedFields.push("slaPaused");
          if (payload.slaPaused) {
            ensureOpenPause();
          } else {
            closeOpenPauses();
            if (!hasPauseReason) ticket.pauseReason = "";
          }
        }

        if (hasPauseReason && ticket.status !== "done") {
          ticket.pauseReason = String(payload.pauseReason || "").trim().slice(0, 300);
          changedFields.push("pauseReason");
        }

        if (hasCloseRequested && ticket.status !== "done") {
          ticket.closeRequested = nextCloseRequested;
          ticket.closureRequestedAt = nextCloseRequested ? (ticket.closureRequestedAt || nowIso()) : null;
          changedFields.push("closeRequested");
        }

        if (hasRating) {
          ticket.rating = ratingVal;
          if (hasRatingComment) {
            const rawComment = Object.hasOwn(payload, "ratingComment") ? payload.ratingComment : payload.csatComment;
            ticket.ratingComment = String(rawComment || "").trim().slice(0, 500);
          }
          ticket.ratedAt = nowIso();
          ratedNow = true;
          if (ticket.closeRequested && ticket.status !== "done") {
            ticket.status = "done";
            ticket.closeRequested = false;
            ticket.slaPaused = false;
            ticket.closedAt = nowIso();
            closeOpenPauses();
            becameDone = true;
          }
        }

        ticket.updatedAt = nowIso();

        // 4. Append-only audit logs without leaking anonymous identity or body
        const isAnonOwnerAction = ticket.anonymous && isAnonOwner;
        const auditActorId = isAnonOwnerAction ? "ANONYMOUS" : session.userId;
        const auditActorRole = isAnonOwnerAction ? "ANONYMOUS" : session.role;

        if (wantsHandlerFields && (!becameDone || changedFields.some((f) => f !== "status"))) {
          appendAudit(state, {
            actorId: auditActorId,
            actorRole: auditActorRole,
            action: "TICKET_UPDATED",
            target: ticket.code,
            summary: ticket.anonymous
              ? `Cập nhật phiếu bảo mật ẩn danh ${ticket.code} (${changedFields.join(", ")}).`
              : `Cập nhật phiếu ${ticket.code} (${changedFields.join(", ")}).`,
          });
        }

        if (becameDone) {
          appendAudit(state, {
            actorId: auditActorId,
            actorRole: auditActorRole,
            action: "TICKET_CLOSED",
            target: ticket.code,
            summary: ticket.anonymous
              ? `Đóng phiếu bảo mật ẩn danh ${ticket.code}.`
              : `Đóng phiếu ${ticket.code}.`,
          });
        }

        if (ratedNow) {
          appendAudit(state, {
            actorId: ticket.anonymous ? "ANONYMOUS" : session.userId,
            actorRole: ticket.anonymous ? "ANONYMOUS" : session.role,
            action: "TICKET_RATED",
            target: ticket.code,
            summary: ticket.anonymous
              ? `Đánh giá CSAT phiếu bảo mật ẩn danh (${ratingVal}/5 sao).`
              : `Đánh giá CSAT phiếu ${ticket.code} (${ratingVal}/5 sao).`,
          });
        }

        return projectTicketForSession(ticket, session, { includeAnonymousOwner: true });
      });
    },

    async replyTicket(session, ticketId, text, lookupKey = undefined) {
      const cleanText = String(text || "").trim();
      if (!cleanText) throw new StoreError(400, "INVALID_INPUT", "Nội dung phản hồi trống.");
      return runSerialized((state) => {
        const ticket = findTicket(state, ticketId);
        const usingLookup = lookupKey !== undefined;
        if (usingLookup && !matchesTicketLookupKey(ticket, lookupKey)) {
          throw new StoreError(403, "FORBIDDEN", "Mã phiếu hoặc khóa tra cứu không hợp lệ.");
        }
        if (!ticket) throw new StoreError(404, "NOT_FOUND", "Không tìm thấy phiếu.");
        if (!usingLookup && !projectTicketForSession(ticket, session, { includeAnonymousOwner: true })) {
          throw new StoreError(403, "FORBIDDEN", "Bạn không có quyền phản hồi phiếu này.");
        }
        if (ticket.status === "done") {
          throw new StoreError(409, "TICKET_CLOSED", "Phiếu đã đóng và khóa vĩnh viễn.");
        }
        const isAnonSender = ticket.anonymous && (usingLookup || isAnonymousTicketOwner(ticket, session));
        const msg = {
          id: makeId("TM"),
          senderId: isAnonSender ? null : session.userId,
          senderRole: isAnonSender ? "ANONYMOUS" : session.role,
          text: cleanText.slice(0, 2000),
          createdAt: nowIso(),
        };
        ticket.messages.push(msg);
        ticket.updatedAt = nowIso();
        return clone(msg);
      });
    },

    async listHrChats(session) {
      const state = await ensureLoaded();
      return state.hrLiveSessions.map((c) => projectHrChatForSession(c, session)).filter(Boolean);
    },

    async getHrChat(session, chatId) {
      const state = await ensureLoaded();
      const chat = state.hrLiveSessions.find((c) => c.id === chatId);
      if (!chat) throw new StoreError(404, "NOT_FOUND", "Không tìm thấy phiên hỗ trợ HR.");
      const projected = projectHrChatForSession(chat, session);
      if (!projected) throw new StoreError(403, "FORBIDDEN", "Bạn không có quyền truy cập phiên hỗ trợ này.");
      return projected;
    },

    async startHrChat(session, body) {
      const question = String(body?.question || "").trim();
      if (!question) throw new StoreError(400, "INVALID_INPUT", "Thiếu câu hỏi cần chuyển cho HR.");
      const anonymous = Boolean(body?.anonymous);
      const botReply = String(body?.botReply || "").trim();
      const priorMessages = Array.isArray(body?.priorMessages) ? body.priorMessages.slice(-6) : [];
      const convId = String(body?.convId || makeId("CONV"));

      return runSerialized((state) => {
        if (!state.systemConfig.features?.enableLiveHrChat) {
          throw new StoreError(403, "FEATURE_DISABLED", "Chức năng chat trực tiếp HR đang tắt trong cấu hình IT.");
        }
        const messages = [];
        for (const pm of priorMessages) {
          if (pm && pm.text) {
            messages.push({
              id: makeId("HCM"),
              senderType: pm.senderType === "bot" ? "bot" : "user",
              senderId: pm.senderType === "bot" ? "crema" : session.userId,
              text: String(pm.text).slice(0, 1500),
              createdAt: pm.createdAt || nowIso(),
            });
          }
        }
        const anchorMsg = {
          id: makeId("HCM"),
          senderType: "user",
          senderId: anonymous ? null : session.userId,
          text: question.slice(0, 2000),
          createdAt: nowIso(),
        };
        messages.push(anchorMsg);
        if (botReply) {
          messages.push({
            id: makeId("HCM"),
            senderType: "bot",
            senderId: "crema",
            text: botReply.slice(0, 2000),
            createdAt: nowIso(),
          });
        }
        messages.push({
          id: makeId("HCM"),
          senderType: "divider",
          senderId: "system",
          text: anonymous
            ? "Kênh bảo mật ẩn danh: Chỉ Trưởng phòng Nhân sự và Tổng Giám đốc xem được từ câu hỏi này trở đi."
            : (state.hrPresence.online
                ? "Đã kết nối Phòng Nhân sự. HR chỉ xem được nội dung từ câu hỏi này trở đi."
                : "HR đang ngoài giờ trực. Tin nhắn đã được giữ lại và chỉ hiển thị từ câu hỏi này trở đi."),
          createdAt: nowIso(),
        });

        const chat = {
          id: makeId("HRC"),
          convId,
          userId: session.userId,
          anonymous,
          status: "open",
          linkedTicketCode: null,
          hrSeenFromMsgId: anchorMsg.id,
          createdAt: nowIso(),
          updatedAt: nowIso(),
          rating: null,
          messages,
        };
        state.hrLiveSessions.unshift(chat);
        appendAudit(state, {
          actorId: anonymous ? "ANONYMOUS" : session.userId,
          actorRole: anonymous ? "ANONYMOUS" : session.role,
          action: anonymous ? "HR_CHAT_ANON_STARTED" : "HR_CHAT_STARTED",
          target: chat.id,
          summary: anonymous ? "Mở phiên hỗ trợ HR ẩn danh." : `Mở phiên hỗ trợ trực tiếp ${chat.id}.`,
        });
        return projectHrChatForSession(chat, session);
      });
    },

    async postHrChatMessage(session, chatId, text) {
      const cleanText = String(text || "").trim();
      if (!cleanText) throw new StoreError(400, "INVALID_INPUT", "Nội dung tin nhắn trống.");
      return runSerialized((state) => {
        const chat = state.hrLiveSessions.find((c) => c.id === chatId);
        if (!chat) throw new StoreError(404, "NOT_FOUND", "Không tìm thấy phiên hỗ trợ HR.");
        const projected = projectHrChatForSession(chat, session);
        if (!projected) throw new StoreError(403, "FORBIDDEN", "Bạn không có quyền tham gia phiên hỗ trợ này.");
        if (chat.status !== "open") {
          throw new StoreError(409, "INVALID_STATE", `Phiên hỗ trợ đã ở trạng thái ${chat.status}.`);
        }
        const isOwner = chat.userId === session.userId;
        const senderType = isOwner ? "user" : "hr";
        const msg = {
          id: makeId("HCM"),
          senderType,
          senderId: chat.anonymous && isOwner ? null : session.userId,
          senderRole: session.role,
          text: cleanText.slice(0, 2000),
          createdAt: nowIso(),
        };
        chat.messages.push(msg);
        chat.updatedAt = nowIso();
        return { message: clone(msg), session: projectHrChatForSession(chat, session) };
      });
    },

    async transitionHrChat(session, chatId, targetStatus, payload = {}) {
      return runSerialized((state) => {
        const chat = state.hrLiveSessions.find((c) => c.id === chatId);
        if (!chat) throw new StoreError(404, "NOT_FOUND", "Không tìm thấy phiên hỗ trợ HR.");
        const projected = projectHrChatForSession(chat, session);
        if (!projected) throw new StoreError(403, "FORBIDDEN", "Bạn không có quyền thao tác trên phiên này.");

        const allowedTargets = HR_CHAT_TRANSITIONS[chat.status] || new Set();
        if (!allowedTargets.has(targetStatus)) {
          throw new StoreError(
            409,
            "INVALID_TRANSITION",
            `Không thể chuyển phiên hỗ trợ từ '${chat.status}' sang '${targetStatus}'.`
          );
        }

        if (targetStatus === "escalated") {
          const canEscalate = chat.anonymous ? SENSITIVE_ROLES.has(session.role) : HR_STAFF_ROLES.has(session.role);
          if (!canEscalate) {
            throw new StoreError(403, "FORBIDDEN", "Chỉ bộ phận HR có quyền chuyển phiên chat thành phiếu chính thức.");
          }
          const visibleMsgs = sliceHrVisibleMessages(chat).filter((m) => m.senderType !== "divider");
          const compiledBody = visibleMsgs
            .map((m) => `[${m.senderType === "hr" ? "HR" : m.senderType === "bot" ? "Crema" : "Nhân sự"}]: ${m.text}`)
            .join("\n");
          const code = nextTicketCode(state);
          const createdTs = nowIso();
          const ticket = {
            id: makeId("T"),
            code,
            creator: chat.anonymous ? null : chat.userId,
            lookupOwnerId: chat.anonymous ? chat.userId : null,
            ticketType: chat.anonymous ? "report" : "request",
            serviceType: chat.anonymous ? "report" : String(payload?.serviceType || "payroll"),
            title: String(payload?.title || `Chuyển tiếp từ Chat HR (${chat.id})`).slice(0, 160),
            body: compiledBody.slice(0, 4000) || "Chuyển tiếp từ phiên chat trực tiếp HR.",
            anonymous: chat.anonymous,
            status: "assigned",
            priority: chat.anonymous ? null : "normal",
            assignee: session.userId,
            primaryDept: "HR",
            supportingDepts: [],
            routingNote: "",
            slaPaused: false,
            pauseReason: "",
            pauses: [],
            closeRequested: false,
            closureRequestedAt: null,
            closedAt: null,
            received: true,
            receivedAt: createdTs,
            receivedBy: session.userId,
            rating: null,
            ratingComment: "",
            ratedAt: null,
            cc: [],
            source: "crema_live_chat",
            linkedChatId: chat.id,
            createdAt: createdTs,
            updatedAt: createdTs,
            messages: [],
          };
          state.tickets.unshift(ticket);
          chat.status = "escalated";
          chat.linkedTicketCode = code;
          chat.updatedAt = nowIso();
          chat.messages.push({
            id: makeId("HCM"),
            senderType: "divider",
            senderId: "system",
            text: `Phiên hỗ trợ đã được chuyển thành Phiếu chính thức ${code} để theo dõi tiến độ SLA.`,
            createdAt: nowIso(),
          });
          appendAudit(state, {
            actorId: session.userId,
            actorRole: session.role,
            action: "HR_CHAT_ESCALATED",
            target: `${chat.id} -> ${code}`,
            summary: `Chuyển phiên chat ${chat.id} thành phiếu ${code}.`,
          });
          return { session: projectHrChatForSession(chat, session), ticket: projectTicketOutput(ticket) };
        }

        // targetStatus === 'closed'
        const isOwner = Boolean(chat.userId) && chat.userId === session.userId;
        const hasRating = payload?.rating !== null && payload?.rating !== undefined;
        if (hasRating && !isOwner) {
          throw new StoreError(403, "FORBIDDEN", "Chỉ người mở phiên mới được gửi điểm đánh giá CSAT.");
        }
        const ratingVal = hasRating ? Number(payload.rating) : null;
        if (ratingVal !== null && (!Number.isInteger(ratingVal) || ratingVal < 1 || ratingVal > 5)) {
          throw new StoreError(400, "INVALID_RATING", "Đánh giá phải từ 1 đến 5 sao.");
        }
        chat.status = "closed";
        chat.rating = ratingVal;
        chat.updatedAt = nowIso();
        chat.messages.push({
          id: makeId("HCM"),
          senderType: "divider",
          senderId: "system",
          text: ratingVal
            ? `Phiên hỗ trợ HR đã kết thúc (${ratingVal}/5 sao). Quay lại trợ lý Crema AI.`
            : "Phiên hỗ trợ HR đã kết thúc. Quay lại trợ lý Crema AI.",
          createdAt: nowIso(),
        });
        appendAudit(state, {
          actorId: chat.anonymous && isOwner ? "ANONYMOUS" : session.userId,
          actorRole: chat.anonymous && isOwner ? "ANONYMOUS" : session.role,
          action: "HR_CHAT_CLOSED",
          target: chat.id,
          summary: ratingVal
            ? `Đóng phiên hỗ trợ HR ${chat.id} (đánh giá ${ratingVal}/5 sao).`
            : `Đóng phiên hỗ trợ HR ${chat.id}.`,
        });
        return { session: projectHrChatForSession(chat, session) };
      });
    },

    async updateHrPresence(session, online) {
      if (session.role !== "HR_HANDLER" && session.role !== "HR_MANAGER") {
        throw new StoreError(403, "FORBIDDEN", "Chỉ bộ phận Nhân sự mới được đổi trạng thái trực tuyến.");
      }
      return runSerialized((state) => {
        state.hrPresence = {
          ...state.hrPresence,
          online: Boolean(online),
          updatedBy: session.userId,
          updatedAt: nowIso(),
        };
        return clone(state.hrPresence);
      });
    },

    async listCcBccItems(session, kind) {
      if (!["news", "cards", "wishes"].includes(kind)) {
        throw new StoreError(400, "INVALID_KIND", "Loại dữ liệu CC/BCC không hợp lệ.");
      }
      const state = await ensureLoaded();
      return (state.ccBccItems[kind] || []).map((i) => projectCcBccItem(i, session)).filter(Boolean);
    },

    async createCcBccItem(session, kind, body) {
      if (!["news", "cards", "wishes"].includes(kind)) {
        throw new StoreError(400, "INVALID_KIND", "Loại dữ liệu CC/BCC không hợp lệ.");
      }
      return runSerialized((state) => {
        const secret = kind === "wishes" && Boolean(body?.secret);
        const ccAllowed =
          !secret &&
          (kind === "news" ? state.systemConfig.features?.enableNewsCcBcc : state.systemConfig.features?.enableCardCcBcc);
        const validUserIds = new Set(state.users.map((u) => u.id));
        const cc = ccAllowed && Array.isArray(body?.cc)
          ? [...new Set(body.cc.map(String).filter((id) => validUserIds.has(id) && id !== session.userId))]
          : [];
        const bcc = ccAllowed && Array.isArray(body?.bcc)
          ? [...new Set(body.bcc.map(String).filter((id) => validUserIds.has(id) && id !== session.userId && !cc.includes(id)))]
          : [];
        const item = {
          id: makeId(kind.slice(0, 1).toUpperCase()),
          sender: session.userId,
          recipient: body?.recipient ? String(body.recipient) : null,
          visibility: body?.visibility === "public" ? "public" : "private",
          secret,
          title: body?.title ? String(body.title).slice(0, 160) : undefined,
          message: body?.message ? String(body.message).slice(0, 1000) : undefined,
          cc,
          bcc,
          createdAt: nowIso(),
        };
        state.ccBccItems[kind].unshift(item);
        appendAudit(state, {
          actorId: session.userId,
          actorRole: session.role,
          action: `CC_BCC_${kind.toUpperCase()}_CREATED`,
          target: item.id,
          summary: `Tạo ${kind} (${cc.length} CC, ${bcc.length} BCC).`,
        });
        return projectCcBccItem(item, session);
      });
    },

    async getAiProfile(session) {
      const state = await ensureLoaded();
      return getUserAiProfile(state, session);
    },

    async saveAiProfile(session, body) {
      const allowedLen = new Set(["short", "balanced", "detailed"]);
      const allowedTone = new Set(["auto", "direct", "formal", "friendly"]);
      const allowedFmt = new Set(["bullets", "table", "paragraphs"]);
      const length = allowedLen.has(body?.length) ? body.length : "balanced";
      const tone = allowedTone.has(body?.tone) ? body.tone : "auto";
      const format = allowedFmt.has(body?.format) ? body.format : "bullets";
      const allowedPresets = new Set(["default", "professional", "friendly", "concise", "custom"]);
      const stylePreset = allowedPresets.has(body?.stylePreset) ? body.stylePreset : "custom";
      const customInstructions = String(body?.customInstructions || "").trim().slice(0, 300);
      const rawMemories = Array.isArray(body?.memories) ? body.memories : [];
      const memories = rawMemories
        .slice(0, 8)
        .map((m) => ({
          id: typeof m === "object" && m?.id ? String(m.id) : makeId("MEM"),
          text: String(typeof m === "string" ? m : m?.text || "").trim().slice(0, 160),
          createdAt: typeof m === "object" && m?.createdAt ? String(m.createdAt) : todayIso(),
        }))
        .filter((m) => m.text.length > 0);

      return runSerialized((state) => {
        if (!state.systemConfig.features?.enableAiPersonalization) {
          throw new StoreError(403, "FEATURE_DISABLED", "Quản trị IT đang tắt tính năng cá nhân hóa AI.");
        }
        state.aiProfiles[session.userId] = { length, tone, format, stylePreset, customInstructions, memories, updatedAt: nowIso() };
        return getUserAiProfile(state, session);
      });
    },

    // === IT ADMIN & 4-PATH DUAL-CONTROL ===
    async adminListUsers(session) {
      if (!AUDIT_VIEWER_ROLES.has(session.role)) {
        throw new StoreError(403, "FORBIDDEN", "Không có quyền xem danh sách tài khoản quản trị.");
      }
      const state = await ensureLoaded();
      return state.users.map(sanitizeUser);
    },

    async adminCreateUser(session, body) {
      if (session.role !== "SUPER_ADMIN") {
        throw new StoreError(403, "FORBIDDEN", "Chỉ Quản trị IT (SUPER_ADMIN) được tạo tài khoản.");
      }
      const name = String(body?.name || "").trim();
      const username = String(body?.username || "").trim().toLowerCase();
      const email = normalizeEmail(body?.email);
      const role = String(body?.role || "EMPLOYEE_FACTORY").trim();
      const department = String(body?.department || "Sản xuất").trim();

      if (name.length < 2 || !/^[a-z][a-z0-9.]{2,49}$/.test(username) || !VALID_ROLES.has(role)) {
        throw new StoreError(400, "INVALID_INPUT", "Thông tin họ tên, username hoặc vai trò không hợp lệ.");
      }
      if (email && !isValidEmail(email)) {
        throw new StoreError(400, "INVALID_EMAIL", "Định dạng email không hợp lệ.");
      }

      return runSerialized((state) => {
        if (state.users.some((u) => u.username.toLowerCase() === username)) {
          throw new StoreError(409, "DUPLICATE_USERNAME", "Tên đăng nhập đã tồn tại.");
        }
        if (email && state.users.some((u) => u.email && u.email.toLowerCase() === email)) {
          throw new StoreError(409, "DUPLICATE_EMAIL", "Email này đã được gán cho một tài khoản khác (quy tắc 1 người = 1 email).");
        }

        // Dual-Control Path 1: Creating user with HR_MANAGER or GENERAL_DIRECTOR role
        if (SENSITIVE_ROLES.has(role)) {
          const approval = {
            id: makeId("APR"),
            type: "CREATE_SENSITIVE_USER",
            status: "PENDING_DUAL_APPROVAL",
            requestedBy: session.userId,
            requestedByRole: session.role,
            requestedAt: nowIso(),
            payload: { name, username, email, role, department },
            summary: `IT (${session.userId}) yêu cầu tạo tài khoản mới '${username}' với vai trò nhạy cảm ${role}.`,
          };
          state.pendingApprovals.unshift(approval);
          appendAudit(state, {
            actorId: session.userId,
            actorRole: session.role,
            action: "DUAL_CONTROL_REQUESTED",
            target: username,
            outcome: "PENDING",
            summary: approval.summary,
          });
          notifySensitiveReviewers(state, approval.summary, approval.id);
          return { status: "PENDING_DUAL_APPROVAL", approval: clone(approval) };
        }

        let n = state.users.length + 1;
        while (state.users.some((u) => u.id === `ILD-${String(n).padStart(3, "0")}`)) n++;
        const newUser = {
          id: `ILD-${String(n).padStart(3, "0")}`,
          username,
          email,
          name,
          role,
          department,
          locked: false,
          mustChange: true,
        };
        state.users.push(newUser);
        appendAudit(state, {
          actorId: session.userId,
          actorRole: session.role,
          action: "USER_CREATED",
          target: newUser.id,
          summary: `Cấp tài khoản ${newUser.id} (${username}, ${role}).`,
        });
        return { status: "CREATED", user: sanitizeUser(newUser) };
      });
    },

    async adminUpdateUser(session, targetId, body) {
      if (session.role !== "SUPER_ADMIN") {
        throw new StoreError(403, "FORBIDDEN", "Chỉ Quản trị IT (SUPER_ADMIN) được chỉnh sửa tài khoản.");
      }
      return runSerialized((state) => {
        const target = state.users.find((u) => u.id === targetId);
        if (!target) throw new StoreError(404, "NOT_FOUND", "Không tìm thấy tài khoản.");

        const nextRole = body?.role !== undefined ? String(body.role).trim() : target.role;
        const nextEmail = body?.email !== undefined ? normalizeEmail(body.email) : target.email;
        const nextLocked = body?.locked !== undefined ? Boolean(body.locked) : target.locked;
        const nextDept = body?.department !== undefined ? String(body.department).trim() : target.department;

        if (!VALID_ROLES.has(nextRole)) {
          throw new StoreError(400, "INVALID_ROLE", "Vai trò không hợp lệ.");
        }
        if (nextEmail && !isValidEmail(nextEmail)) {
          throw new StoreError(400, "INVALID_EMAIL", "Định dạng email không hợp lệ.");
        }

        // Hard ban: IT Admin can NEVER change their own role or lock themselves
        if (session.userId === target.id && (nextRole !== target.role || nextLocked !== target.locked)) {
          appendAudit(state, {
            actorId: session.userId,
            actorRole: session.role,
            action: "SELF_ROLE_CHANGE_BLOCKED",
            target: target.id,
            outcome: "DENIED",
            summary: "Chặn Quản trị IT tự thay đổi vai trò hoặc trạng thái khóa của chính mình.",
          });
          throw new StoreError(403, "SELF_PRIVILEGE_CHANGE_FORBIDDEN", "Quản trị IT không được phép tự thay đổi vai trò của chính mình.");
        }

        // Enforce 1-person = 1 unique email
        if (nextEmail && state.users.some((u) => u.id !== target.id && u.email && u.email.toLowerCase() === nextEmail)) {
          throw new StoreError(409, "DUPLICATE_EMAIL", "Email này đã thuộc về tài khoản khác (1 người = 1 email).");
        }

        const roleChanged = nextRole !== target.role;
        const emailChanged = nextEmail !== (target.email || "");
        const lockChanged = nextLocked !== Boolean(target.locked);
        const touchesSensitiveRole = SENSITIVE_ROLES.has(target.role) || SENSITIVE_ROLES.has(nextRole);

        // Dual-Control Path 2 (role change into/out of HR_MANAGER/GD) & Path 3 (email/lock change on HR_MANAGER/GD)
        if ((roleChanged && touchesSensitiveRole) || ((emailChanged || lockChanged) && SENSITIVE_ROLES.has(target.role))) {
          const approvalType = roleChanged
            ? "SENSITIVE_ROLE_CHANGE"
            : emailChanged
              ? "SENSITIVE_EMAIL_CHANGE"
              : "SENSITIVE_LOCK_CHANGE";
          const approval = {
            id: makeId("APR"),
            type: approvalType,
            status: "PENDING_DUAL_APPROVAL",
            requestedBy: session.userId,
            requestedByRole: session.role,
            requestedAt: nowIso(),
            payload: {
              targetId: target.id,
              nextRole,
              nextEmail,
              nextDept,
              nextLocked,
              original: {
                role: target.role,
                email: target.email || "",
                department: target.department || "",
                locked: Boolean(target.locked),
              },
            },
            summary: roleChanged
              ? `IT (${session.userId}) yêu cầu đổi vai trò ${target.id} từ ${target.role} sang ${nextRole}.`
              : emailChanged
                ? `IT (${session.userId}) yêu cầu đổi email của vai trò nhạy cảm ${target.id} (${target.role}).`
                : `IT (${session.userId}) yêu cầu đổi trạng thái khóa của vai trò nhạy cảm ${target.id} (${target.role}).`,
          };
          state.pendingApprovals.unshift(approval);
          appendAudit(state, {
            actorId: session.userId,
            actorRole: session.role,
            action: "DUAL_CONTROL_REQUESTED",
            target: target.id,
            outcome: "PENDING",
            summary: approval.summary,
          });
          notifySensitiveReviewers(state, approval.summary, approval.id);
          return { status: "PENDING_DUAL_APPROVAL", approval: clone(approval) };
        }

        if (roleChanged || lockChanged) revokeUserSessions(state, target);
        target.role = nextRole;
        target.email = nextEmail;
        target.locked = nextLocked;
        target.department = nextDept;
        appendAudit(state, {
          actorId: session.userId,
          actorRole: session.role,
          action: "USER_UPDATED",
          target: target.id,
          summary: `Cập nhật tài khoản ${target.id} (role=${target.role}, locked=${target.locked}).`,
        });
        return { status: "UPDATED", user: sanitizeUser(target) };
      });
    },

    async adminResetPassword(session, targetId) {
      if (session.role !== "SUPER_ADMIN") {
        throw new StoreError(403, "FORBIDDEN", "Chỉ Quản trị IT (SUPER_ADMIN) được đặt lại mật khẩu.");
      }
      return runSerialized((state) => {
        const target = state.users.find((u) => u.id === targetId);
        if (!target) throw new StoreError(404, "NOT_FOUND", "Không tìm thấy tài khoản.");

        // Dual-Control Path 3: Password reset on HR_MANAGER or GENERAL_DIRECTOR
        if (SENSITIVE_ROLES.has(target.role)) {
          const approval = {
            id: makeId("APR"),
            type: "SENSITIVE_PASSWORD_RESET",
            status: "PENDING_DUAL_APPROVAL",
            requestedBy: session.userId,
            requestedByRole: session.role,
            requestedAt: nowIso(),
            payload: { targetId: target.id },
            summary: `IT (${session.userId}) yêu cầu đặt lại mật khẩu tài khoản nhạy cảm ${target.id} (${target.role}).`,
          };
          state.pendingApprovals.unshift(approval);
          appendAudit(state, {
            actorId: session.userId,
            actorRole: session.role,
            action: "DUAL_CONTROL_REQUESTED",
            target: target.id,
            outcome: "PENDING",
            summary: approval.summary,
          });
          notifySensitiveReviewers(state, approval.summary, approval.id);
          return { status: "PENDING_DUAL_APPROVAL", approval: clone(approval) };
        }

        resetUserCredential(state, target);
        appendAudit(state, {
          actorId: session.userId,
          actorRole: session.role,
          action: "PASSWORD_RESET_FLAGGED",
          target: target.id,
          summary: `Đặt cờ yêu cầu đổi mật khẩu cho ${target.id}.`,
        });
        return { status: "UPDATED", user: sanitizeUser(target) };
      });
    },

    async adminUpdateConfig(session, patch) {
      if (session.role !== "SUPER_ADMIN") {
        throw new StoreError(403, "FORBIDDEN", "Chỉ Quản trị IT (SUPER_ADMIN) được thay đổi cấu hình hệ thống.");
      }
      return runSerialized((state) => {
        const allowedSections = ["features", "sla", "storage", "company", "ai", "security"];
        for (const sec of allowedSections) {
          if (patch && typeof patch[sec] === "object" && patch[sec] !== null) {
            if (sec === "security" && patch.security.dualControlRequired === false) {
              throw new StoreError(403, "DUAL_CONTROL_IMMUTABLE", "Không được tắt cơ chế Dual-Control bằng thao tác đơn lẻ.");
            }
            state.systemConfig[sec] = { ...state.systemConfig[sec], ...patch[sec] };
          }
        }
        appendAudit(state, {
          actorId: session.userId,
          actorRole: session.role,
          action: "SYSTEM_CONFIG_UPDATED",
          target: "systemConfig",
          summary: `Cập nhật cấu hình hệ thống (${Object.keys(patch || {}).join(", ")}).`,
        });
        return { status: "UPDATED", systemConfig: clone(state.systemConfig) };
      });
    },

    async adminImportConfig(session, importedJson) {
      if (session.role !== "SUPER_ADMIN") {
        throw new StoreError(403, "FORBIDDEN", "Chỉ Quản trị IT (SUPER_ADMIN) được nhập cấu hình JSON.");
      }
      if (!importedJson || typeof importedJson !== "object") {
        throw new StoreError(400, "INVALID_JSON", "Tệp JSON cấu hình không hợp lệ.");
      }
      return runSerialized((state) => {
        // Dual-Control Path 4: Importing JSON touching security, roles, users, or dualControl
        const touchesProtected =
          Boolean(importedJson.security) ||
          Boolean(importedJson.users) ||
          Boolean(importedJson.roles) ||
          Boolean(importedJson.dualControl);

        if (touchesProtected) {
          const approval = {
            id: makeId("APR"),
            type: "SENSITIVE_CONFIG_IMPORT",
            status: "PENDING_DUAL_APPROVAL",
            requestedBy: session.userId,
            requestedByRole: session.role,
            requestedAt: nowIso(),
            payload: { importedJson: clone(importedJson) },
            summary: `IT (${session.userId}) yêu cầu nhập tệp JSON cấu hình có tác động tới bảo mật/vai trò.`,
          };
          state.pendingApprovals.unshift(approval);
          appendAudit(state, {
            actorId: session.userId,
            actorRole: session.role,
            action: "DUAL_CONTROL_REQUESTED",
            target: "config_import",
            outcome: "PENDING",
            summary: approval.summary,
          });
          notifySensitiveReviewers(state, approval.summary, approval.id);
          return { status: "PENDING_DUAL_APPROVAL", approval: clone(approval) };
        }

        for (const sec of ["features", "sla", "storage", "company", "ai"]) {
          if (importedJson[sec] && typeof importedJson[sec] === "object") {
            state.systemConfig[sec] = { ...state.systemConfig[sec], ...importedJson[sec] };
          }
        }
        appendAudit(state, {
          actorId: session.userId,
          actorRole: session.role,
          action: "SYSTEM_CONFIG_IMPORTED",
          target: "systemConfig",
          summary: "Nhập cấu hình vận hành (không tác động bảo mật/vai trò).",
        });
        return { status: "IMPORTED", systemConfig: clone(state.systemConfig) };
      });
    },

    async adminDecideApproval(session, approvalId, decision) {
      if (!SENSITIVE_ROLES.has(session.role)) {
        throw new StoreError(403, "FORBIDDEN", "Chỉ Trưởng phòng Nhân sự hoặc Tổng Giám đốc mới có quyền duyệt Dual-Control.");
      }
      if (!["approve", "reject"].includes(decision)) {
        throw new StoreError(400, "INVALID_DECISION", "Quyết định phải là 'approve' hoặc 'reject'.");
      }
      return runSerialized((state) => {
        const approval = state.pendingApprovals.find((a) => a.id === approvalId);
        if (!approval) throw new StoreError(404, "NOT_FOUND", "Không tìm thấy yêu cầu chờ duyệt.");
        if (approval.status !== "PENDING_DUAL_APPROVAL") {
          throw new StoreError(409, "ALREADY_DECIDED", "Yêu cầu này đã được xử lý trước đó.");
        }
        // Hard invariant: Approver MUST NOT be the requester
        if (approval.requestedBy === session.userId) {
          appendAudit(state, {
            actorId: session.userId,
            actorRole: session.role,
            action: "SELF_APPROVAL_BLOCKED",
            target: approval.id,
            outcome: "DENIED",
            summary: "Chặn người yêu cầu tự phê duyệt yêu cầu Dual-Control của chính mình.",
          });
          throw new StoreError(403, "SELF_APPROVAL_FORBIDDEN", "Người duyệt bắt buộc phải khác người gửi yêu cầu.");
        }

        const markDecided = (status) => {
          approval.status = status;
          approval.decidedBy = session.userId;
          approval.decidedByRole = session.role;
          approval.decidedAt = nowIso();
        };

        if (decision === "reject") {
          markDecided("REJECTED");
          appendAudit(state, {
            actorId: session.userId,
            actorRole: session.role,
            action: "DUAL_CONTROL_REJECTED",
            target: approval.id,
            outcome: "REJECTED",
            summary: `Từ chối yêu cầu ${approval.type} (${approval.id}).`,
          });
          return { status: "REJECTED", approval: clone(approval) };
        }

        // Apply approved action
        const p = approval.payload || {};
        if (approval.type === "CREATE_SENSITIVE_USER") {
          if (state.users.some((u) => u.username.toLowerCase() === String(p.username || "").toLowerCase())) {
            throw new StoreError(409, "DUPLICATE_USERNAME", "Tên đăng nhập đã tồn tại.");
          }
          if (p.email && state.users.some((u) => u.email && u.email.toLowerCase() === String(p.email).toLowerCase())) {
            throw new StoreError(409, "DUPLICATE_EMAIL", "Email này đã thuộc về tài khoản khác (1 người = 1 email).");
          }
          let n = state.users.length + 1;
          while (state.users.some((u) => u.id === `ILD-${String(n).padStart(3, "0")}`)) n++;
          state.users.push({
            id: `ILD-${String(n).padStart(3, "0")}`,
            username: p.username,
            email: p.email || "",
            name: p.name,
            role: p.role,
            department: p.department || "Nhân sự",
            locked: false,
            mustChange: true,
          });
        } else if (
          approval.type === "SENSITIVE_ROLE_CHANGE" ||
          approval.type === "SENSITIVE_EMAIL_CHANGE" ||
          approval.type === "SENSITIVE_LOCK_CHANGE"
        ) {
          const target = state.users.find((u) => u.id === p.targetId);
          const original = p.original;
          if (
            !target ||
            !original ||
            original.role !== target.role ||
            original.email !== (target.email || "") ||
            original.department !== (target.department || "") ||
            original.locked !== Boolean(target.locked)
          ) {
            throw new StoreError(
              409,
              "STALE_APPROVAL",
              "Không thể xác nhận thông tin tài khoản lúc gửi. Hãy từ chối yêu cầu cũ và lập lại."
            );
          }
          if (p.nextEmail && state.users.some((u) => u.id !== target.id && u.email && u.email.toLowerCase() === String(p.nextEmail).toLowerCase())) {
            throw new StoreError(409, "DUPLICATE_EMAIL", "Email này đã thuộc về tài khoản khác (1 người = 1 email).");
          }
          const roleChanged = p.nextRole && VALID_ROLES.has(p.nextRole) && p.nextRole !== target.role;
          const lockChanged = p.nextLocked !== undefined && Boolean(p.nextLocked) !== Boolean(target.locked);
          if (roleChanged || lockChanged) revokeUserSessions(state, target);
          if (roleChanged) target.role = p.nextRole;
          if (p.nextEmail !== undefined) target.email = p.nextEmail;
          if (p.nextDept !== undefined) target.department = p.nextDept;
          if (p.nextLocked !== undefined) target.locked = Boolean(p.nextLocked);
        } else if (approval.type === "SENSITIVE_PASSWORD_RESET") {
          const target = state.users.find((u) => u.id === p.targetId);
          if (target) resetUserCredential(state, target);
        } else if (approval.type === "SENSITIVE_CONFIG_IMPORT" && p.importedJson) {
          for (const sec of ["features", "sla", "storage", "company", "ai", "security"]) {
            if (p.importedJson[sec] && typeof p.importedJson[sec] === "object") {
              state.systemConfig[sec] = { ...state.systemConfig[sec], ...p.importedJson[sec] };
            }
          }
          state.systemConfig.security.dualControlRequired = true;
        }

        markDecided("APPROVED");
        appendAudit(state, {
          actorId: session.userId,
          actorRole: session.role,
          action: "DUAL_CONTROL_APPROVED",
          target: approval.id,
          outcome: "OK",
          summary: `Phê duyệt và áp dụng ${approval.type} (${approval.id}).`,
        });
        return { status: "APPROVED", approval: clone(approval) };
      });
    },

    async listAuditLogs(session) {
      if (!AUDIT_VIEWER_ROLES.has(session.role)) {
        throw new StoreError(403, "FORBIDDEN", "Không có quyền xem Nhật ký Kiểm toán Bảo mật.");
      }
      const state = await ensureLoaded();
      return clone(state.auditLogs.slice().reverse());
    },

    async listApprovals(session) {
      if (!AUDIT_VIEWER_ROLES.has(session.role)) {
        throw new StoreError(403, "FORBIDDEN", "Không có quyền xem danh sách yêu cầu duyệt Dual-Control.");
      }
      const state = await ensureLoaded();
      return clone(state.pendingApprovals);
    },

    async exportGdprData(session) {
      const state = await ensureLoaded();
      const me = state.users.find((u) => u.id === session.userId);
      const myTickets = state.tickets.filter((t) => t.creator === session.userId).map(clone);
      const myChats = state.hrLiveSessions.filter((c) => c.userId === session.userId).map(clone);
      const myProfile = getUserAiProfile(state, session);
      return {
        exportedAt: nowIso(),
        legalNotice: "Bản sao dữ liệu cá nhân theo quyền truy cập dữ liệu (GDPR Điều 15 & Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15).",
        account: me ? sanitizeUser(me) : null,
        aiProfile: myProfile,
        namedTickets: myTickets,
        hrLiveSessions: myChats,
      };
    },

    async deleteUserCremaHistory(session) {
      return runSerialized((state) => {
        const before = state.hrLiveSessions.length;
        state.hrLiveSessions = state.hrLiveSessions.filter((c) => c.userId !== session.userId);
        delete state.aiProfiles[session.userId];
        const removed = before - state.hrLiveSessions.length;
        appendAudit(state, {
          actorId: session.userId,
          actorRole: session.role,
          action: "GDPR_CREMA_HISTORY_DELETED",
          target: session.userId,
          summary: `Người dùng tự xóa hồ sơ AI và ${removed} phiên chat Crema/HR.`,
        });
        return { deletedSessions: removed, aiProfileCleared: true };
      });
    },
  };
}
