import crypto from "node:crypto";

export const SESSION_COOKIE_NAME = "ild_portal_session";
const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours

// Canonical portal roster matching 01_Modular_Prototype/src/scripts/02_strings.js
export const PORTAL_USERS = {
  "ILD-001": { id: "ILD-001", username: "anh.a", role: "EMPLOYEE_FACTORY" },
  "ILD-002": { id: "ILD-002", username: "chi.b", role: "HR_HANDLER" },
  "ILD-003": { id: "ILD-003", username: "chi.c", role: "HR_MANAGER" },
  "ILD-004": { id: "ILD-004", username: "anh.d", role: "GENERAL_DIRECTOR" },
  "ILD-005": { id: "ILD-005", username: "linh.pn", role: "DIGITAL_ADMIN" },
  "ILD-006": { id: "ILD-006", username: "hoang.nm", role: "DEPT_MANAGER" },
  "ILD-007": { id: "ILD-007", username: "minh.lh", role: "ENGINEER" },
  "ILD-008": { id: "ILD-008", username: "it.nm", role: "SUPER_ADMIN" },
};

let ephemeralDevSecret = "";

export function readEnv(name, fallback = "") {
  try {
    if (typeof globalThis.Netlify !== "undefined" && globalThis.Netlify?.env?.get) {
      const v = globalThis.Netlify.env.get(name);
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        return String(v).trim();
      }
    }
  } catch {
    // ignore outside Netlify runtime
  }
  const pv = process.env[name];
  return pv && String(pv).trim() !== "" ? String(pv).trim() : fallback;
}

function getSigningSecret() {
  const explicit = readEnv("PORTAL_SESSION_SECRET");
  if (explicit) return explicit;
  const hrKey = readEnv("CREMA_HR_API_KEY") || readEnv("HR_API_KEY");
  if (hrKey) {
    return crypto.createHash("sha256").update(`ild-portal-hmac:${hrKey}`).digest("hex");
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString("hex");
  }
  return ephemeralDevSecret;
}

export function resolvePortalUser(identifier) {
  const raw = String(identifier || "").trim();
  if (!raw) return null;
  if (PORTAL_USERS[raw]) return PORTAL_USERS[raw];
  const lower = raw.toLowerCase();
  return Object.values(PORTAL_USERS).find((u) => u.username.toLowerCase() === lower) || null;
}

export function signSessionToken(user) {
  const payload = {
    userId: user.id,
    username: user.username,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const bodyB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sigB64 = crypto
    .createHmac("sha256", getSigningSecret())
    .update(bodyB64)
    .digest("base64url");
  return { token: `${bodyB64}.${sigB64}`, payload };
}

export function verifySessionToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [bodyB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(bodyB64)
    .digest("base64url");
  const a = Buffer.from(sigB64, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(bodyB64, "base64url").toString("utf8"));
    if (!parsed || typeof parsed.exp !== "number" || parsed.exp * 1000 <= Date.now()) {
      return null;
    }
    if (!parsed.userId || !parsed.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader) {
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

export function getSessionFromRequest(req) {
  const cookies = parseCookieHeader(req.headers.get("cookie") || "");
  return verifySessionToken(cookies[SESSION_COOKIE_NAME] || "");
}

export function buildSessionCookieHeader(token, isHttps, maxAge = SESSION_TTL_SECONDS) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}
