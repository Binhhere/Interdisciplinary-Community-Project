import { randomUUID } from "node:crypto";

// This is a throwaway, in-memory store for the local pitch with sample data.
// Keep dates aligned with ENV.businessDate in src/scripts/01_config.js.
const DEMO_DATE = "2026-11-02";
const DEMO_EXPIRY = "2026-12-31";
const MAX_ARTICLES = 80;
const MAX_CATEGORIES = 40;
const MAX_JSON_BYTES = 64 * 1024;

const BASE_CATEGORIES = [
  ["news-life", "Cuộc sống iLD"],
  ["news-hr", "Chính sách nhân sự"],
  ["news-production", "Thông báo Sản xuất"],
  ["news-safety", "Thông báo an toàn"],
  ["news-quality", "Tiêu chuẩn chất lượng"],
  ["news-environment", "Môi trường & EHS"],
  ["news-culture", "Văn hóa doanh nghiệp"],
  ["news-company", "Tin công ty"],
  ["news-technical", "Quy định kỹ thuật"],
  ["news-hse-rules", "Quy định HSE"],
];
const WRITE_ROLES = new Set(["HR_HANDLER", "HR_MANAGER", "DEPT_MANAGER", "DIGITAL_ADMIN", "GENERAL_DIRECTOR"]);
const DEPARTMENTS = new Set(["ALL", "PRODUCTION", "HSE", "SAFETY", "HR", "TECH", "QA"]);
const DEPT_REVIEW = new Set(["PRODUCTION", "HSE", "SAFETY", "TECH", "QA"]);
const KINDS = new Set(["news", "action", "rule"]);
const IMAGES = new Set(["hero", "factory", "together", "harvest", "tanks", "tanks2", "beans", "machine", "clean", "lab", "crew"]);

class NewsDemoError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
function fail(status, code, message) {
  throw new NewsDemoError(status, code, message);
}
function demoResult(status, code, error) {
  return { status, body: { code, error } };
}
function requireRecord(data) {
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    fail(400, "invalid_input", "Expected a JSON object.");
  }
  return data;
}
function textField(value, max, { required = false, multiline = false } = {}) {
  if (value == null && !required) return "";
  if (typeof value !== "string") fail(400, "invalid_input", "Expected text.");
  const raw = value.normalize("NFC").replace(/\r\n?/g, "\n").trim();
  const text = multiline ? raw : raw.replace(/\s+/gu, " ");
  const allowedControls = multiline ? /[\u0000-\u0008\u000B-\u001F\u007F]/u : /[\u0000-\u001F\u007F]/u;
  if ((required && !text) || [...text].length > max || allowedControls.test(text)) {
    fail(400, "invalid_input", "Text is missing, invalid, or too long.");
  }
  return text;
}
function paragraphField(value) {
  if (value == null || value === "") return [];
  const parts = typeof value === "string" ? value.split(/\n\s*\n/) : value;
  if (!Array.isArray(parts) || parts.length > 32) fail(400, "invalid_input", "Too many paragraphs.");
  return parts.map((item) => textField(item, 4000, { multiline: true })).filter(Boolean);
}
function dateField(value, fallback) {
  const text = textField(value, 10) || fallback;
  const parsed = /^\d{4}-\d{2}-\d{2}$/u.test(text) ? new Date(text + "T00:00:00Z") : null;
  if (!parsed || !Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== text) {
    fail(400, "invalid_date", "Use a valid YYYY-MM-DD date.");
  }
  return text;
}
function canApprove(article, actor) {
  if (article.status !== "pending" || article.author === actor.userId || article.expires < DEMO_DATE) return false;
  if (article.emergency || actor.role === "GENERAL_DIRECTOR") return actor.role === "GENERAL_DIRECTOR";
  if (actor.role === "HR_MANAGER") return article.dept === "HR" || article.dept === "ALL";
  return actor.role === "DEPT_MANAGER" && DEPT_REVIEW.has(article.dept);
}
function canRead(article, actor) {
  return (article.status === "published" && article.effective <= DEMO_DATE) ||
    article.author === actor.userId || article.approver === actor.userId ||
    canApprove(article, actor) ||
    (article.status !== "published" && ["HR_MANAGER", "GENERAL_DIRECTOR"].includes(actor.role));
}
function readyToRead(article) {
  return article.status === "published" && article.effective <= DEMO_DATE;
}
function dateNow() {
  return new Date().toISOString();
}

export function isLocalDemoRequest(req, requireOrigin = false) {
  const address = req.socket.remoteAddress || "";
  if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(address)) return false;
  const host = req.headers.host || "";
  if (!/^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/iu.test(host)) return false;
  if (["forwarded", "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "via"]
    .some((key) => Object.hasOwn(req.headers, key))) return false;
  return !requireOrigin || req.headers.origin === "http://" + host;
}

async function parsePost(req) {
  if (!/^application\/json(?:\s*;.*)?$/iu.test(req.headers["content-type"] || "")) {
    fail(415, "invalid_content_type", "Expected application/json.");
  }
  if (Number(req.headers["content-length"] || 0) > MAX_JSON_BYTES) {
    req.resume();
    fail(413, "payload_too_large", "The demo article is too large.");
  }
  let total = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    total += chunk.length;
    if (total > MAX_JSON_BYTES) {
      req.resume();
      fail(413, "payload_too_large", "The demo article is too large.");
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    fail(400, "invalid_json", "Invalid JSON.");
  }
}

export function createNewsDemoHandler() {
  const categories = new Map(BASE_CATEGORIES.map(([id, name]) => [id, { id, name, archived: false }]));
  const articles = new Map();
  const instanceId = randomUUID();
  let version = 0;
  let nextNumber = 1;

  function snapshot(actor) {
    return {
      actorId: actor.userId,
      instanceId,
      version,
      categories: [...categories.values()],
      news: [...articles.values()]
        .filter((article) => canRead(article, actor))
        .reverse()
        .map((article) => ({
          ...article,
          category: categories.get(article.categoryId)?.name ?? article.category,
          readBy: article.readBy.includes(actor.userId) ? [actor.userId] : [],
          ...((article.author === actor.userId || article.approver === actor.userId ||
            actor.role === "HR_MANAGER") ? { readCount: article.readBy.length } : {}),
        })),
    };
  }
  function categoryName(value, id) {
    const name = textField(value, 60, { required: true });
    if ([...categories.values()].some((category) => category.id !== id &&
      category.name.toLocaleLowerCase("vi") === name.toLocaleLowerCase("vi"))) {
      fail(409, "duplicate_category", "A category with that name already exists.");
    }
    return name;
  }

  function handleAction(data, actor) {
    const { action } = requireRecord(data);
    if (["category-create", "category-rename", "category-archive", "category-restore"].includes(action)) {
      if (actor.role !== "HR_MANAGER") fail(403, "forbidden", "Only the HR manager can manage categories.");
      if (action === "category-create") {
        if (categories.size >= MAX_CATEGORIES) fail(409, "demo_limit", "The demo category limit has been reached.");
        const name = categoryName(data.name);
        const id = "news-category-" + randomUUID();
        categories.set(id, { id, name, archived: false });
        version++;
        return { id };
      }
      const category = categories.get(data.id);
      if (!category) fail(404, "not_found", "Category not found.");
      const state = { name: category.name, archived: category.archived };
      if (action === "category-rename") state.name = categoryName(data.name, category.id);
      else state.archived = action === "category-archive";
      if (state.name !== category.name || state.archived !== category.archived) {
        Object.assign(category, state);
        version++;
      }
      return { id: category.id };
    }
    if (action === "submit") {
      if (!WRITE_ROLES.has(actor.role)) fail(403, "forbidden", "Your role cannot submit articles.");
      const input = requireRecord(data.article);
      const isEdit = typeof data.articleId === "string" && data.articleId.length > 0;
      const old = isEdit ? articles.get(data.articleId) : null;
      if (isEdit && (!old || old.author !== actor.userId)) fail(404, "not_found", "Article not found.");
      if (old && (!["pending", "rejected"].includes(old.status) || data.expectedRevision !== old.revision)) {
        fail(409, "stale_article", "The article changed. Refresh before editing.");
      }
      if (!old && articles.size >= MAX_ARTICLES) fail(409, "demo_limit", "The demo article limit has been reached.");

      const category = categories.get(input.categoryId);
      if (!category || (category.archived && old?.categoryId !== category.id)) {
        fail(400, "invalid_category", "Select an active category.");
      }
      const kind = input.kind || "news";
      const dept = input.dept || "ALL";
      if (!KINDS.has(kind) || !DEPARTMENTS.has(dept)) fail(400, "invalid_input", "Invalid article type or department.");
      const effective = dateField(input.effective, DEMO_DATE);
      const expires = dateField(input.expires, DEMO_EXPIRY);
      if (expires < effective || expires < DEMO_DATE) {
        fail(400, "invalid_date", "The article expiry must not be before its effective date or the demo date.");
      }
      const title = textField(input.title, 160, { required: true });
      const lead = textField(input.lead, 1200, { required: true });
      const body1 = paragraphField(input.body1);
      const body2 = paragraphField(input.body2);
      if (!body1.length || Buffer.byteLength([...body1, ...body2].join("\n"), "utf8") > 16384) {
        fail(400, "invalid_input", "Article body is missing or too long.");
      }
      const docCode = textField(input.docCode, 48);
      if (docCode && !/^[\p{L}\p{N} _./-]+$/u.test(docCode)) fail(400, "invalid_input", "Invalid document code.");
      if (input.tags != null && (!Array.isArray(input.tags) || input.tags.length > 16)) {
        fail(400, "invalid_input", "Too many tags.");
      }
      const now = dateNow();
      const article = {
        id: old?.id ?? ("demo-news-" + randomUUID()),
        no: old?.no ?? String(nextNumber).padStart(2, "0"),
        title,
        lead,
        excerpt: lead,
        summary: lead,
        body1,
        body2,
        body: [...body1, ...body2],
        pull: textField(input.pull, 500),
        kind,
        categoryId: category.id,
        category: category.name,
        dept,
        audience: dept,
        docNo: textField(input.docNo, 48),
        kicker: textField(input.kicker, 120),
        tags: (input.tags ?? []).map((tag) => textField(tag, 40)).filter(Boolean),
        image: IMAGES.has(input.image) ? input.image : "factory",
        caption: textField(input.caption, 300),
        image2: IMAGES.has(input.image2) ? input.image2 : null,
        caption2: textField(input.caption2, 300),
        docCode,
        effective,
        expires,
        emergency: input.emergency === true,
        urgent: input.emergency === true,
        status: "pending",
        published: null,
        submittedAt: DEMO_DATE,
        author: actor.userId,
        approver: null,
        approvedAt: null,
        rejectReason: null,
        rejectedAt: null,
        rejectedBy: null,
        readBy: [],
        createdAt: old?.createdAt ?? now,
        updatedAt: now,
        revision: (old?.revision ?? 0) + 1,
      };
      if (!old) nextNumber++;
      articles.set(article.id, article);
      version++;
      return { id: article.id };
    }
    if (["approve", "reject", "ack"].includes(action)) {
      const article = articles.get(data.id);
      if (!article || !canRead(article, actor)) fail(404, "not_found", "Article not found.");
      if (action === "ack") {
        if (!readyToRead(article)) fail(409, "not_published", "The article is not available to read.");
        if (data.read != null && data.read !== true) {
          fail(400, "invalid_input", "Read acknowledgments cannot be cleared.");
        }
        if (!article.readBy.includes(actor.userId)) {
          article.readBy.push(actor.userId);
          version++;
        }
        return { id: article.id };
      }
      if (article.status !== "pending" || data.expectedRevision !== article.revision) {
        fail(409, "stale_article", "The article changed. Refresh before reviewing.");
      }
      if (!canApprove(article, actor)) fail(403, "forbidden", "Your role cannot approve this article.");
      if (action === "approve") {
        article.status = "published";
        article.approver = actor.userId;
        article.approvedAt = DEMO_DATE;
        article.published = DEMO_DATE;
      } else {
        const reason = textField(data.reason, 2000, { required: true, multiline: true });
        article.status = "rejected";
        article.rejectReason = reason;
        article.rejectedAt = DEMO_DATE;
        article.rejectedBy = actor.userId;
      }
      article.revision++;
      article.updatedAt = dateNow();
      version++;
      return { id: article.id };
    }
    fail(400, "invalid_action", "Unsupported demo action.");
  }

  return async function handleNewsDemo(req, pathname, actor) {
    if (!isLocalDemoRequest(req)) return demoResult(404, "not_found", "Not found.");
    const method = (req.method || "GET").toUpperCase();
    const read = method === "GET" && pathname === "/api/news-demo";
    const act = method === "POST" && pathname === "/api/news-demo/actions";
    if (!read && !act) return demoResult(404, "not_found", "Not found.");
    if (!actor) return demoResult(401, "not_authenticated", "Sign in to the demo first.");
    if (act && !isLocalDemoRequest(req, true)) return demoResult(403, "wrong_origin", "Same-origin requests only.");
    try {
      const result = act ? handleAction(await parsePost(req), actor) : {};
      return { status: 200, body: { ...snapshot(actor), ...result } };
    } catch (error) {
      if (error instanceof NewsDemoError) return demoResult(error.status, error.code, error.message);
      return demoResult(400, "invalid_request", "Invalid demo request.");
    }
  };
}
