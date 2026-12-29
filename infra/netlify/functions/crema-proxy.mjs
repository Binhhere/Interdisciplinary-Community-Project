import { readEnv } from "../lib/env.mjs";

const ROLE_C_PROTECTED_ROUTES = new Set(["backlog", "ingest"]);
const ALLOWED_ROUTES = new Set(["health", "chat", "ask", "backlog", "ingest"]);

export default async (req, context) => {
  const url = new URL(req.url);
  const subPath = url.pathname.replace(/^\/api\/crema\/?/, "").replace(/\/+$/, "");

  if (!ALLOWED_ROUTES.has(subPath)) {
    return Response.json({ detail: "Đường dẫn API Crema không hợp lệ." }, { status: 404 });
  }

  if (ROLE_C_PROTECTED_ROUTES.has(subPath)) {
    return Response.json(
      { detail: "Hãy sử dụng máy chủ Portal để truy cập chức năng dành cho Nhân sự." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const backendBase = readEnv("CREMA_BACKEND_URL", "http://127.0.0.1:8000").replace(/\/+$/, "");
  const targetUrl = `${backendBase}/v1/${subPath}${url.search}`;

  const forwardHeaders = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) {
    forwardHeaders.set("content-type", contentType);
  }

  const clientIp =
    context?.ip ||
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "";
  if (clientIp) {
    forwardHeaders.set("x-forwarded-for", clientIp);
  }

  const method = req.method.toUpperCase();
  const fetchOpts = {
    method,
    headers: forwardHeaders,
    signal: AbortSignal.timeout(55000),
  };

  if (method !== "GET" && method !== "HEAD") {
    fetchOpts.body = await req.arrayBuffer();
  }

  try {
    const upstream = await fetch(targetUrl, fetchOpts);
    const respHeaders = new Headers();
    const upstreamCt = upstream.headers.get("content-type") || "application/json; charset=utf-8";
    respHeaders.set("content-type", upstreamCt);
    respHeaders.set("cache-control", "no-store");

    const respBody = await upstream.arrayBuffer();
    return new Response(respBody, {
      status: upstream.status,
      headers: respHeaders,
    });
  } catch (err) {
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    return Response.json(
      {
        detail: isTimeout
          ? "Máy chủ Crema AI phản hồi quá thời gian chờ (có thể đang khởi động lại). Vui lòng thử lại sau giây lát."
          : "Không thể kết nối tới máy chủ Crema AI (CREMA_BACKEND_URL hiện đang ngoại tuyến).",
      },
      { status: isTimeout ? 504 : 503, headers: { "Cache-Control": "no-store" } }
    );
  }
};

export const config = {
  path: "/api/crema/*",
};
