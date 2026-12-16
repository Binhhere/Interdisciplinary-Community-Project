import {
  buildSessionCookieHeader,
  getSessionFromRequest,
  readEnv,
  resolvePortalUser,
  signSessionToken,
} from "../lib/portal_auth.mjs";

function isHttpsRequest(req) {
  const proto = req.headers.get("x-forwarded-proto") || "";
  if (proto.toLowerCase() === "https") return true;
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return false;
  }
}

export default async (req) => {
  const url = new URL(req.url);
  const subPath = url.pathname.replace(/^\/api\/portal-auth\/?/, "").replace(/\/+$/, "");
  const isHttps = isHttpsRequest(req);

  if (req.method === "GET" && (subPath === "session" || subPath === "")) {
    const session = getSessionFromRequest(req);
    if (!session) {
      return Response.json(
        { authenticated: false, userId: null, role: null, isHrManager: false },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }
    return Response.json(
      {
        authenticated: true,
        userId: session.userId,
        username: session.username,
        role: session.role,
        isHrManager: session.role === "HR_MANAGER",
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (req.method === "DELETE" || (req.method === "POST" && subPath === "logout")) {
    return Response.json(
      { authenticated: false, userId: null, role: null, isHrManager: false },
      {
        status: 200,
        headers: {
          "Set-Cookie": buildSessionCookieHeader("", isHttps, 0),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  if (req.method === "POST" && (subPath === "session" || subPath === "login" || subPath === "")) {
    let body = {};
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Dữ liệu đăng nhập không hợp lệ." }, { status: 400 });
    }

    const user = resolvePortalUser(body.userId || body.username);
    if (!user) {
      return Response.json({ error: "Tài khoản không tồn tại trong danh sách nội bộ." }, { status: 401 });
    }

    // Optional server-side password enforcement for Role C (HR_MANAGER) when PORTAL_HR_PASSWORD is set
    const hrPassword = readEnv("PORTAL_HR_PASSWORD");
    if (user.role === "HR_MANAGER" && hrPassword) {
      const provided = String(body.password || "");
      if (provided !== hrPassword) {
        return Response.json(
          { error: "Mật khẩu xác thực Trưởng phòng Nhân sự (Role C) chưa đúng." },
          { status: 401 }
        );
      }
    }

    const { token, payload } = signSessionToken(user);
    return Response.json(
      {
        authenticated: true,
        userId: payload.userId,
        username: payload.username,
        role: payload.role,
        isHrManager: payload.role === "HR_MANAGER",
      },
      {
        status: 200,
        headers: {
          "Set-Cookie": buildSessionCookieHeader(token, isHttps),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config = {
  path: "/api/portal-auth/*",
};
