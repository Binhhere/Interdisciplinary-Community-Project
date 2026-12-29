import crypto from "node:crypto";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createNewsDemoHandler } from "./news-demo.mjs";
import { createPortalStore, StoreError } from "./server/portal-store.server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname);
const PORT = Number(process.env.PORT || 3000);
const CUSTOMER_DEMO = process.argv.includes("--customer-demo");
const NEWS_DEMO_ENABLED = !CUSTOMER_DEMO && process.env.NEWS_DEMO_SYNC === "1" &&
  process.env.NODE_ENV !== "production" &&
  !process.env.RAILWAY_ENVIRONMENT_ID && !process.env.RAILWAY_PROJECT_ID;
const newsDemo = NEWS_DEMO_ENABLED ? createNewsDemoHandler() : null;

const SESSION_COOKIE_NAME = CUSTOMER_DEMO ? "ild_preview_session" : "ild_portal_session";
const DEMO_BROWSER_COOKIE = "ild_preview_browser";
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const DEMO_ACCOUNTS = new Set(["ILD-001", "ILD-002", "ILD-003", "ILD-004", "ILD-008"]);
const MAX_DEMO_BROWSERS = 128;
const demoBrowsers = new Map();
const ROLE_C_PROTECTED_ROUTES = new Set(["backlog", "ingest"]);
const PROVIDER_STATUS_ROLES = new Set(["HR_MANAGER", "SUPER_ADMIN"]);
const ALLOWED_CREMA_ROUTES = new Set(["health", "chat", "ask", "backlog", "ingest", "provider/status"]);

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const rateLimitBuckets = new Map();

const CONTENT_SECURITY_POLICY =
  "default-src 'self'; img-src 'self' data: blob: https://images.pexels.com; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-src 'self'; connect-src 'self'";

const IFRAME_STUDIO_CSP =
  "default-src 'self'; img-src 'self' data: blob: https://images.pexels.com; font-src 'self' data: https://fonts.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net; frame-src 'self'; connect-src 'self' data: blob: https://fonts.googleapis.com https://fonts.gstatic.com https://cdn.jsdelivr.net";

function isIframeStudioPath(pathname) {
  let rel = String(pathname || "");
  if (rel.startsWith("/ild-code/")) rel = rel.slice("/ild-code".length);
  return (
    rel === "/editor" ||
    rel.startsWith("/editor/") ||
    rel === "/cards" ||
    rel.startsWith("/cards/")
  );
}

const BLOCKED_STATIC_TOP_LEVEL = new Set([
  "server",
  ".portal-data",
  "server.mjs",
  "news-demo.mjs",
  "package.json",
  "package-lock.json",
  "railway.json",
  "build.py",
]);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function readEnv(name, fallback = "") {
  const v = process.env[name];
  return v && String(v).trim() !== "" ? String(v).trim() : fallback;
}

const LOCAL_DEMO_AUTH = !CUSTOMER_DEMO && process.env.PORTAL_DEMO_AUTH === "1";
const PORTAL_DEMO_AUTH = CUSTOMER_DEMO || LOCAL_DEMO_AUTH;
const PLATFORM_DEPLOYMENT = Boolean(process.env.RAILWAY_ENVIRONMENT_ID || process.env.RAILWAY_PROJECT_ID);
if (LOCAL_DEMO_AUTH && (process.env.NODE_ENV === "production" || PLATFORM_DEPLOYMENT)) {
  throw new Error("PORTAL_DEMO_AUTH is only available for local non-production use.");
}
const PORTAL_DATA_DIR = readEnv("PORTAL_DATA_DIR") || path.join(ROOT_DIR, ".portal-data");
const PORTAL_AUTH_DATA_DIR = LOCAL_DEMO_AUTH ? path.join(PORTAL_DATA_DIR, ".demo-auth") : PORTAL_DATA_DIR;
const persistentPortalStore = CUSTOMER_DEMO ? null : createPortalStore({
  dataDir: PORTAL_AUTH_DATA_DIR,
  demoAuth: LOCAL_DEMO_AUTH,
});

function parseCookieHeader(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of String(cookieHeader).split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (name) {
      try {
        out[name] = decodeURIComponent(val);
      } catch {
        out[name] = val;
      }
    }
  }
  return out;
}

function getPortalStore(cookies) {
  if (!CUSTOMER_DEMO) return persistentPortalStore;
  const browser = demoBrowsers.get(cookies[DEMO_BROWSER_COOKIE]);
  return browser && browser.expiresAt > Date.now() ? browser.store : null;
}

function createDemoBrowser() {
  const now = Date.now();
  for (const [id, browser] of demoBrowsers) {
    if (browser.expiresAt <= now) demoBrowsers.delete(id);
  }
  if (demoBrowsers.size >= MAX_DEMO_BROWSERS) return null;
  const id = crypto.randomBytes(32).toString("base64url");
  const store = createPortalStore({ dataDir: null, demoAuth: true });
  demoBrowsers.set(id, { store, expiresAt: now + SESSION_TTL_SECONDS * 1000 });
  return { id, store };
}

async function getSessionFromNodeReq(req) {
  const cookies = parseCookieHeader(req.headers.cookie || "");
  return getPortalStore(cookies)?.getSession(cookies[SESSION_COOKIE_NAME] || "") ?? null;
}

function buildPortalCookieHeader(name, token, isHttps, maxAge) {
  const parts = [
    `${name}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (maxAge !== null) parts.push(`Max-Age=${maxAge}`);
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

function buildSessionCookieHeader(token, isHttps, maxAge = SESSION_TTL_SECONDS) {
  return buildPortalCookieHeader(SESSION_COOKIE_NAME, token, isHttps, maxAge);
}

function isHttpsRequest(req) {
  if (req.socket?.encrypted) return true;
  if (!PLATFORM_DEPLOYMENT) return false;
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return proto.split(",")[0].trim() === "https";
}

function getClientIp(req) {
  if (PLATFORM_DEPLOYMENT) {
    const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    if (fwd) return fwd;
  }
  return req.socket?.remoteAddress || "unknown";
}

function applySecurityHeaders(res, isHttps, pathname = "/") {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "geolocation=(), payment=(), usb=()");
  res.setHeader(
    "Content-Security-Policy",
    isIframeStudioPath(pathname) ? IFRAME_STUDIO_CSP : CONTENT_SECURITY_POLICY
  );
  if (isHttps) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
}

function checkRateLimit(req, bucket, limit = RATE_LIMIT_MAX_REQUESTS, windowMs = RATE_LIMIT_WINDOW_MS) {
  if (process.env.NODE_ENV === "test" && !PLATFORM_DEPLOYMENT && readEnv("PORTAL_DISABLE_RATE_LIMIT") === "1") {
    return { allowed: true, retryAfter: 0 };
  }
  const now = Date.now();
  const cutoff = now - windowMs;
  const key = `${bucket}:${getClientIp(req)}`;
  let timestamps = rateLimitBuckets.get(key) || [];
  timestamps = timestamps.filter((ts) => ts > cutoff);

  if (timestamps.length >= limit) {
    rateLimitBuckets.set(key, timestamps);
    const retryAfter = Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000));
    return { allowed: false, retryAfter };
  }

  timestamps.push(now);
  rateLimitBuckets.set(key, timestamps);

  if (rateLimitBuckets.size > 4096) {
    for (const [entryKey, list] of rateLimitBuckets.entries()) {
      const active = list.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        rateLimitBuckets.delete(entryKey);
      } else {
        rateLimitBuckets.set(entryKey, active);
      }
    }
  }
  return { allowed: true, retryAfter: 0 };
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
}

async function readBodyBuffer(req, maxBytes = 5 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new Error("BODY_TOO_LARGE");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readJsonBody(req, maxBytes = 256 * 1024) {
  let buf;
  try {
    buf = await readBodyBuffer(req, maxBytes);
  } catch (err) {
    if (err?.message === "BODY_TOO_LARGE") {
      throw new StoreError(413, "PAYLOAD_TOO_LARGE", "Dữ liệu gửi lên vượt quá giới hạn cho phép.");
    }
    throw new StoreError(400, "INVALID_BODY", "Không thể đọc dữ liệu gửi lên.");
  }
  if (!buf.length) return {};
  let parsed;
  try {
    parsed = JSON.parse(buf.toString("utf8"));
  } catch {
    throw new StoreError(400, "INVALID_JSON", "Dữ liệu JSON không hợp lệ.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new StoreError(400, "INVALID_JSON", "Dữ liệu JSON phải là đối tượng hợp lệ.");
  }
  return parsed;
}

function decodePathParam(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    throw new StoreError(400, "INVALID_PARAM", "Tham số đường dẫn không hợp lệ.");
  }
}

async function handlePortalAuth(req, res, pathname) {
  const subPath = pathname.replace(/^\/api\/portal-auth\/?/, "").replace(/\/+$/, "");
  const method = (req.method || "GET").toUpperCase();
  const isHttps = isHttpsRequest(req);
  if (method === "POST" && subPath !== "logout" &&
      !/^application\/json(?:\s*;|\s*$)/i.test(String(req.headers["content-type"] || ""))) {
    return sendJson(res, 415, { error: "Yêu cầu cần có định dạng JSON.", code: "UNSUPPORTED_MEDIA_TYPE" });
  }

  const isSessionRateLimited =
    subPath === "session" || (method === "POST" && ["login", "", "password"].includes(subPath));
  if (isSessionRateLimited && method !== "DELETE") {
    const rl = checkRateLimit(req, `portal-auth:${subPath}`, subPath === "password" ? 10 : RATE_LIMIT_MAX_REQUESTS);
    if (!rl.allowed) {
      return sendJson(
        res,
        429,
        {
          error: "Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau ít phút.",
          code: "RATE_LIMITED",
          retryAfter: rl.retryAfter,
        },
        { "Retry-After": String(rl.retryAfter) }
      );
    }
  }

  const cookies = parseCookieHeader(req.headers.cookie || "");
  const token = cookies[SESSION_COOKIE_NAME] || "";
  let portalStore = getPortalStore(cookies);
  const session = await portalStore?.getSession(token);
  if (method === "GET" && (subPath === "session" || subPath === "")) {
    const user = session ? await portalStore.getUserByIdentifier(session.userId) : null;
    if (token && (!session || !user || user.locked || user.role !== session.role)) {
      await portalStore?.logout(token);
    }
    const active = user && !user.locked && user.role === session?.role;
    return sendJson(res, 200, active ? {
      authenticated: true,
      userId: user.id,
      username: user.username,
      role: user.role,
      isHrManager: user.role === "HR_MANAGER",
      isSuperAdmin: user.role === "SUPER_ADMIN",
      demoAuth: PORTAL_DEMO_AUTH,
      sharedDevice: session.sharedDevice,
      user,
    } : {
      authenticated: false,
      userId: null,
      username: null,
      role: null,
      isHrManager: false,
      isSuperAdmin: false,
      demoAuth: PORTAL_DEMO_AUTH,
    }, token && !active ? { "Set-Cookie": buildSessionCookieHeader("", isHttps, 0) } : {});
  }

  if (method === "DELETE" || (method === "POST" && subPath === "logout")) {
    await portalStore?.logout(token);
    const logoutCookies = [buildSessionCookieHeader("", isHttps, 0)];
    if (CUSTOMER_DEMO && session?.sharedDevice) {
      demoBrowsers.delete(cookies[DEMO_BROWSER_COOKIE]);
      logoutCookies.push(buildPortalCookieHeader(DEMO_BROWSER_COOKIE, "", isHttps, 0));
    }
    return sendJson(res, 200, { authenticated: false, userId: null, role: null, isHrManager: false, demoAuth: PORTAL_DEMO_AUTH },
      { "Set-Cookie": logoutCookies });
  }

  if (method === "POST" && (subPath === "session" || subPath === "login" || subPath === "")) {
    let body;
    try {
      const buf = await readBodyBuffer(req, 64 * 1024);
      body = buf.length ? JSON.parse(buf.toString("utf8")) : {};
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid login body");
    } catch {
      return sendJson(res, 400, { error: "Dữ liệu đăng nhập không hợp lệ.", code: "INVALID_JSON" });
    }

    const identifier = body.userId || body.username || body.email || body.identifier;
    if (typeof identifier !== "string" || (!PORTAL_DEMO_AUTH && typeof body.password !== "string") ||
        (CUSTOMER_DEMO && !DEMO_ACCOUNTS.has(identifier))) {
      return sendJson(res, 401, { error: "Thông tin đăng nhập chưa đúng.", code: "INVALID_CREDENTIALS" });
    }
    let newDemoBrowser;
    if (!portalStore) {
      newDemoBrowser = createDemoBrowser();
      if (!newDemoBrowser) return sendJson(res, 503, { error: "Bản demo đang bận. Hãy thử lại sau." });
      portalStore = newDemoBrowser.store;
    }
    const sharedDevice = body.sharedDevice === true;
    const authenticated = await portalStore.login(identifier, String(body.password || ""), token, sharedDevice);
    if (!authenticated) {
      return sendJson(res, 401, { error: "Thông tin đăng nhập chưa đúng.", code: "INVALID_CREDENTIALS" });
    }
    const user = await portalStore.getUserByIdentifier(authenticated.userId);
    const loginCookies = [buildSessionCookieHeader(authenticated.token, isHttps, sharedDevice ? null : SESSION_TTL_SECONDS)];
    if (newDemoBrowser) {
      loginCookies.push(buildPortalCookieHeader(DEMO_BROWSER_COOKIE, newDemoBrowser.id, isHttps, null));
    }
    return sendJson(res, 200, {
      authenticated: true,
      userId: authenticated.userId,
      username: authenticated.username,
      role: authenticated.role,
      isHrManager: authenticated.role === "HR_MANAGER",
      isSuperAdmin: authenticated.role === "SUPER_ADMIN",
      demoAuth: PORTAL_DEMO_AUTH,
      sharedDevice,
      user,
    }, { "Set-Cookie": loginCookies });
  }

  if (method === "POST" && subPath === "password") {
    if (!session) return sendJson(res, 401, { code: "UNAUTHORIZED", error: "Hãy đăng nhập lại." });
    let body;
    try {
      const buf = await readBodyBuffer(req, 64 * 1024);
      body = buf.length ? JSON.parse(buf.toString("utf8")) : {};
    } catch {
      return sendJson(res, 400, { error: "Dữ liệu không hợp lệ.", code: "INVALID_JSON" });
    }
    try {
      await portalStore.changePassword(token, body?.currentPassword, body?.newPassword);
      return sendJson(res, 200, { changed: true, authenticated: false },
        { "Set-Cookie": buildSessionCookieHeader("", isHttps, 0) });
    } catch (error) {
      return sendJson(res, error.status || 400, { error: error.message, code: error.code || "INVALID_PASSWORD" });
    }
  }

  return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
}

async function handlePortalApi(req, res, urlObj) {
  const cookies = parseCookieHeader(req.headers.cookie || "");
  const portalStore = getPortalStore(cookies);
  const session = await portalStore?.getSession(cookies[SESSION_COOKIE_NAME] || "");
  if (!session) {
    return sendJson(res, 401, {
      error: "Phiên đăng nhập chưa hợp lệ hoặc đã hết hạn.",
      code: "UNAUTHORIZED",
    });
  }

  const liveUser = await portalStore.getUserByIdentifier(session.userId);
  if (liveUser && liveUser.locked) {
    return sendJson(res, 403, {
      error: "Tài khoản đã bị khóa bởi Quản trị IT.",
      code: "ACCOUNT_LOCKED",
    });
  }

  const subPath = urlObj.pathname.replace(/^\/api\/portal\/?/, "").replace(/\/+$/, "");
  const segments = subPath ? subPath.split("/") : [];
  const method = (req.method || "GET").toUpperCase();

  try {
    // GET /api/portal/state
    if (subPath === "state") {
      if (method !== "GET") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
      const data = await portalStore.projectStateForSession(session);
      return sendJson(res, 200, data);
    }

    // /api/portal/tickets and per-ticket actions
    if (segments[0] === "tickets") {
      if (segments.length === 1) {
        if (method === "GET") {
          return sendJson(res, 200, await portalStore.listTickets(session));
        }
        if (method === "POST") {
          const body = await readJsonBody(req);
          return sendJson(res, 201, await portalStore.createTicket(session, body));
        }
        return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
      }
      if (segments.length === 2) {
        const id = decodePathParam(segments[1]);
        if (method === "GET") {
          return sendJson(res, 200, await portalStore.getTicket(session, id));
        }
        if (method === "PATCH") {
          const body = await readJsonBody(req);
          return sendJson(res, 200, await portalStore.updateTicket(session, id, body));
        }
        return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
      }
      if (segments.length === 3 && ["lookup", "lookup-key", "reply"].includes(segments[2])) {
        if (method !== "POST") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        const id = decodePathParam(segments[1]);
        if (segments[2] === "lookup-key") {
          return sendJson(res, 200, await portalStore.reissueTicketLookupKey(session, id));
        }
        const body = await readJsonBody(req);
        if (segments[2] === "lookup") {
          return sendJson(res, 200, await portalStore.lookupTicket(session, id, body?.lookupKey));
        }
        return sendJson(res, 200, await portalStore.replyTicket(session, id, body?.text ?? body?.message, body?.lookupKey));
      }
    }

    // /api/portal/hr-chat/*
    if (segments[0] === "hr-chat") {
      if (segments.length === 1) {
        if (method !== "GET") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        return sendJson(res, 200, await portalStore.listHrChats(session));
      }
      if (segments.length === 2 && segments[1] === "start") {
        if (method !== "POST") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        const body = await readJsonBody(req);
        return sendJson(res, 201, await portalStore.startHrChat(session, body));
      }
      if (segments.length === 2 && segments[1] === "presence") {
        if (method !== "PATCH") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        const body = await readJsonBody(req);
        if (typeof body.online !== "boolean") {
          throw new StoreError(400, "INVALID_INPUT", "Trường 'online' phải là giá trị true hoặc false.");
        }
        return sendJson(res, 200, await portalStore.updateHrPresence(session, body.online));
      }
      if (segments.length === 2) {
        if (method !== "GET") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        const id = decodePathParam(segments[1]);
        return sendJson(res, 200, await portalStore.getHrChat(session, id));
      }
      if (segments.length === 3 && segments[2] === "message") {
        if (method !== "POST") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        const id = decodePathParam(segments[1]);
        const body = await readJsonBody(req);
        return sendJson(res, 200, await portalStore.postHrChatMessage(session, id, body.text ?? body.message));
      }
      if (segments.length === 3 && segments[2] === "escalate") {
        if (method !== "POST") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        const id = decodePathParam(segments[1]);
        const body = await readJsonBody(req);
        return sendJson(res, 200, await portalStore.transitionHrChat(session, id, "escalated", body));
      }
      if (segments.length === 3 && segments[2] === "close") {
        if (method !== "POST") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        const id = decodePathParam(segments[1]);
        const body = await readJsonBody(req);
        return sendJson(res, 200, await portalStore.transitionHrChat(session, id, "closed", body));
      }
    }

    // /api/portal/cc-bcc/:kind
    if (segments[0] === "cc-bcc" && segments.length === 2) {
      const kind = decodePathParam(segments[1]);
      if (method === "GET") {
        return sendJson(res, 200, await portalStore.listCcBccItems(session, kind));
      }
      if (method === "POST") {
        const body = await readJsonBody(req);
        return sendJson(res, 201, await portalStore.createCcBccItem(session, kind, body));
      }
      return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
    }

    // /api/portal/ai-profile
    if (subPath === "ai-profile") {
      if (method === "GET") {
        return sendJson(res, 200, await portalStore.getAiProfile(session));
      }
      if (method === "PUT") {
        const body = await readJsonBody(req);
        return sendJson(res, 200, await portalStore.saveAiProfile(session, body));
      }
      return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
    }

    // /api/portal/admin/*
    if (segments[0] === "admin") {
      if (segments[1] === "users") {
        if (segments.length === 2) {
          if (method === "GET") {
            return sendJson(res, 200, await portalStore.adminListUsers(session));
          }
          if (method === "POST") {
            const body = await readJsonBody(req);
            const result = await portalStore.adminCreateUser(session, body);
            const status = result.status === "PENDING_DUAL_APPROVAL" ? 202 : 201;
            return sendJson(res, status, result);
          }
          return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        }
        if (segments.length === 3) {
          if (method !== "PATCH") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
          const id = decodePathParam(segments[2]);
          const body = await readJsonBody(req);
          const result = await portalStore.adminUpdateUser(session, id, body);
          const status = result.status === "PENDING_DUAL_APPROVAL" ? 202 : 200;
          return sendJson(res, status, result);
        }
        if (segments.length === 4 && segments[3] === "reset-password") {
          if (method !== "POST") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
          const id = decodePathParam(segments[2]);
          const result = await portalStore.adminResetPassword(session, id);
          const status = result.status === "PENDING_DUAL_APPROVAL" ? 202 : 200;
          return sendJson(res, status, result);
        }
      }

      if (segments[1] === "approvals") {
        if (segments.length === 2) {
          if (method !== "GET") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
          return sendJson(res, 200, await portalStore.listApprovals(session));
        }
        if (segments.length === 4 && segments[3] === "decide") {
          if (method !== "POST") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
          const id = decodePathParam(segments[2]);
          const body = await readJsonBody(req);
          return sendJson(res, 200, await portalStore.adminDecideApproval(session, id, body.decision ?? body.action));
        }
      }

      if (segments[1] === "config") {
        if (segments.length === 2) {
          if (method !== "PATCH") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
          const body = await readJsonBody(req);
          return sendJson(res, 200, await portalStore.adminUpdateConfig(session, body));
        }
        if (segments.length === 3 && segments[2] === "import") {
          if (method !== "POST") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
          const body = await readJsonBody(req, 1024 * 1024);
          const hasTopKeys = [
            "features",
            "sla",
            "storage",
            "company",
            "ai",
            "security",
            "users",
            "roles",
            "dualControl",
          ].some((k) => Object.hasOwn(body, k));
          const payload = !hasTopKeys && body.config && typeof body.config === "object" && !Array.isArray(body.config)
            ? body.config
            : body;
          const result = await portalStore.adminImportConfig(session, payload);
          const status = result.status === "PENDING_DUAL_APPROVAL" ? 202 : 200;
          return sendJson(res, status, result);
        }
      }

      if (segments[1] === "audit" && segments.length === 2) {
        if (method !== "GET") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        return sendJson(res, 200, await portalStore.listAuditLogs(session));
      }
    }

    // /api/portal/gdpr/*
    if (segments[0] === "gdpr") {
      if (segments.length === 2 && segments[1] === "export") {
        if (method !== "GET") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        return sendJson(res, 200, await portalStore.exportGdprData(session));
      }
      if (segments.length === 2 && segments[1] === "crema-history") {
        if (method !== "DELETE") return sendJson(res, 405, { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
        return sendJson(res, 200, await portalStore.deleteUserCremaHistory(session));
      }
    }

    return sendJson(res, 404, { error: "Không tìm thấy đường dẫn API Portal.", code: "NOT_FOUND" });
  } catch (err) {
    if (err instanceof StoreError) {
      return sendJson(res, err.status || 400, {
        error: err.message,
        code: err.code || "STORE_ERROR",
        ...(err.extra || {}),
      });
    }
    throw err;
  }
}

async function handleCremaProxy(req, res, urlObj) {
  const rl = checkRateLimit(req, "crema");
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      {
        detail: "Quá nhiều yêu cầu tới Crema AI trong 1 phút. Vui lòng thử lại sau.",
        code: "RATE_LIMITED",
        retryAfter: rl.retryAfter,
      },
      { "Retry-After": String(rl.retryAfter) }
    );
  }

  const subPath = urlObj.pathname.replace(/^\/api\/crema\/?/, "").replace(/\/+$/, "");
  if (!ALLOWED_CREMA_ROUTES.has(subPath)) {
    return sendJson(res, 404, { detail: "Đường dẫn API Crema không hợp lệ." });
  }

  const backendBase = readEnv("CREMA_BACKEND_URL", "https://crema-rag-api.onrender.com").replace(/\/+$/, "");
  const targetUrl = `${backendBase}/v1/${subPath}${urlObj.search}`;
  const forwardHeaders = new Headers();

  if (req.headers["content-type"]) {
    forwardHeaders.set("content-type", String(req.headers["content-type"]));
  }
  const fwdFor = getClientIp(req);
  if (fwdFor && fwdFor !== "unknown") {
    forwardHeaders.set("x-forwarded-for", fwdFor);
  }

  const session = await getSessionFromNodeReq(req);

  if (ROLE_C_PROTECTED_ROUTES.has(subPath)) {
    if (!session) {
      return sendJson(res, 401, {
        detail: "Phiên đăng nhập chưa hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại bằng tài khoản Trưởng phòng Nhân sự (Chị C).",
      });
    }
    if (session.role !== "HR_MANAGER") {
      return sendJson(res, 403, {
        detail: "Chỉ Trưởng phòng Nhân sự (Role C · Chị C) mới có quyền nạp tài liệu và xem FAQ Backlog.",
      });
    }
    const hrApiKey = readEnv("CREMA_HR_API_KEY") || readEnv("HR_API_KEY") || readEnv("ADMIN_API_KEY");
    if (!hrApiKey) {
      return sendJson(res, 503, { detail: "Máy chủ cổng thông tin chưa cấu hình CREMA_HR_API_KEY." });
    }
    forwardHeaders.set("x-api-key", hrApiKey);
  } else if (subPath === "provider/status") {
    if (!session) {
      return sendJson(res, 401, {
        detail: "Phiên đăng nhập chưa hợp lệ hoặc đã hết hạn.",
      });
    }
    if (!PROVIDER_STATUS_ROLES.has(session.role)) {
      return sendJson(res, 403, {
        detail: "Chỉ Trưởng phòng Nhân sự hoặc Quản trị IT mới có quyền xem trạng thái nhà cung cấp AI.",
      });
    }
    const hrApiKey = readEnv("CREMA_HR_API_KEY") || readEnv("HR_API_KEY") || readEnv("ADMIN_API_KEY");
    if (!hrApiKey) {
      return sendJson(res, 503, { detail: "Máy chủ cổng thông tin chưa cấu hình CREMA_HR_API_KEY." });
    }
    forwardHeaders.set("x-api-key", hrApiKey);
  }

  const method = (req.method || "GET").toUpperCase();
  const fetchOpts = {
    method,
    headers: forwardHeaders,
    signal: AbortSignal.timeout(55000),
  };

  if (method !== "GET" && method !== "HEAD") {
    let rawBody;
    try {
      rawBody = await readBodyBuffer(req, 10 * 1024 * 1024);
    } catch {
      return sendJson(res, 413, { detail: "Tệp gửi lên vượt quá giới hạn cho phép." });
    }

    if (method === "POST" && (subPath === "chat" || subPath === "ask")) {
      let parsed;
      try {
        parsed = rawBody.length ? JSON.parse(rawBody.toString("utf8")) : {};
      } catch {
        return sendJson(res, 400, { detail: "Dữ liệu gửi lên Crema AI phải là JSON hợp lệ." });
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return sendJson(res, 400, { detail: "Dữ liệu gửi lên Crema AI phải là đối tượng JSON." });
      }
      if (session) {
        parsed.user_role = session.role;
      } else if ("user_role" in parsed) {
        delete parsed.user_role;
      }
      fetchOpts.body = Buffer.from(JSON.stringify(parsed), "utf8");
      forwardHeaders.set("content-type", "application/json; charset=utf-8");
    } else {
      fetchOpts.body = rawBody;
    }
  }

  try {
    const upstream = await fetch(targetUrl, fetchOpts);
    const bodyBuf = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, {
      "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(bodyBuf);
  } catch (err) {
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    return sendJson(res, isTimeout ? 504 : 503, {
      detail: isTimeout
        ? "Máy chủ Crema AI phản hồi quá thời gian chờ (có thể đang khởi động lại). Vui lòng thử lại sau giây lát."
        : "Không thể kết nối tới máy chủ Crema AI (CREMA_BACKEND_URL hiện đang ngoại tuyến).",
    });
  }
}

async function serveStatic(req, res, pathname) {
  let relPath = pathname;
  if (relPath === "/ild-code/index.demo.html") {
    relPath = "/index.html";
  } else if (relPath.startsWith("/ild-code/")) {
    relPath = relPath.slice("/ild-code".length);
  }
  if (relPath === "/" || relPath === "") {
    relPath = "/index.html";
  }

  let decoded;
  try {
    decoded = decodeURIComponent(relPath);
  } catch {
    res.writeHead(400);
    return res.end("Bad request");
  }

  if (decoded.includes("\\") || decoded.includes("\0")) {
    res.writeHead(404);
    return res.end("Not found");
  }

  // Block hidden files, server folder, persistent data dir, and server config files
  const segments = decoded.split("/").filter(Boolean);
  const lowerSegments = segments.map((s) => s.toLowerCase());
  if (
    lowerSegments.some((s) => s.startsWith(".") || s === "node_modules" || s.endsWith(".server.mjs")) ||
    (lowerSegments.length > 0 && BLOCKED_STATIC_TOP_LEVEL.has(lowerSegments[0]))
  ) {
    res.writeHead(404);
    return res.end("Not found");
  }

  let filePath = path.resolve(ROOT_DIR, "." + decoded);
  if (filePath !== ROOT_DIR && !filePath.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  try {
    let st = await fs.stat(filePath);
    if (st.isDirectory()) {
      filePath = path.join(filePath, "index.html");
      st = await fs.stat(filePath);
    }
    const physicalPath = await fs.realpath(filePath);
    const relativePath = path.relative(ROOT_DIR, physicalPath);
    if (relativePath === ".." || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath) ||
        /^portal-state\.json(?:\..*\.tmp)?$/i.test(path.basename(physicalPath))) {
      res.writeHead(404);
      return res.end("Not found");
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    const isHtml = ext === ".html";
    let content = null;
    let contentLength = st.size;
    if (isHtml) {
      content = await fs.readFile(filePath);
      const runtimeAttributes = CUSTOMER_DEMO ? 'data-portal-runtime="server" data-portal-customer-demo="true"' : 'data-portal-runtime="server"';
      const html = content.toString("utf8").replace(/<html\b/i, `<html ${runtimeAttributes}`);
      content = Buffer.from(html, "utf8");
      contentLength = content.length;
    }
    res.writeHead(200, {
      "Content-Type": mime,
      "Content-Length": contentLength,
      "Cache-Control": isHtml ? "no-store" : "public, max-age=300",
    });
    if ((req.method || "GET").toUpperCase() === "HEAD") {
      return res.end();
    }
    return res.end(content || await fs.readFile(filePath));
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const isHttps = isHttpsRequest(req);
    const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const p = urlObj.pathname;
    applySecurityHeaders(res, isHttps, p);
    if (LOCAL_DEMO_AUTH && (
      !/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(req.headers.host || "") ||
      ["forwarded", "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "x-real-ip"].some((name) => name in req.headers)
    )) {
      return sendJson(res, 403, { error: "Bản demo chỉ mở trực tiếp trên máy này.", code: "DEMO_LOOPBACK_ONLY" });
    }

    if (p === "/healthz") {
      return sendJson(res, 200, { ok: true, service: "ild-together-portal" });
    }
    if (p === "/api/portal-auth" || p.startsWith("/api/portal-auth/")) {
      return await handlePortalAuth(req, res, p);
    }
    if (p === "/api/portal" || p.startsWith("/api/portal/")) {
      return await handlePortalApi(req, res, urlObj);
    }
    if (p === "/api/news-demo" || p.startsWith("/api/news-demo/")) {
      if (!newsDemo) return sendJson(res, 404, { code: "not_found", error: "Not found." });
      const result = await newsDemo(req, p, await getSessionFromNodeReq(req));
      return sendJson(res, result.status, result.body);
    }
    if (p === "/api/crema" || p.startsWith("/api/crema/")) {
      if (CUSTOMER_DEMO) return sendJson(res, 503, { detail: "Crema dùng dữ liệu mẫu trong bản demo." });
      if (newsDemo) return sendJson(res, 404, { detail: "Crema is not available in the local news demo." });
      return await handleCremaProxy(req, res, urlObj);
    }
    return await serveStatic(req, res, p);
  } catch {
    if (!res.headersSent) {
      return sendJson(res, 500, { error: "Internal server error", code: "INTERNAL_ERROR" });
    }
    res.end();
  }
});

const bindHost = NEWS_DEMO_ENABLED || LOCAL_DEMO_AUTH
  ? "127.0.0.1"
  : readEnv("PORTAL_BIND_HOST", PLATFORM_DEPLOYMENT || process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
server.listen(PORT, bindHost, () => {
  console.log(`iLD Together Portal listening on http://${bindHost}:${server.address().port}`);
});
