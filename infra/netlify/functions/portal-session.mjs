const signedOut = { authenticated: false, userId: null, role: null, demoAuth: false };
const headers = { "Cache-Control": "no-store" };

export default async (req) => {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/api\/portal-auth\/?/, "").replace(/\/+$/, "");
  if (req.method === "GET" && (route === "session" || route === "")) {
    return Response.json(signedOut, { headers });
  }
  if (req.method === "DELETE" || (req.method === "POST" && route === "logout")) {
    return Response.json(signedOut, {
      headers: {
        ...headers,
        "Set-Cookie": "ild_portal_session=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0",
      },
    });
  }
  return Response.json(
    { error: "Hãy mở máy chủ Portal để đăng nhập.", code: "PORTAL_SERVER_REQUIRED" },
    { status: 503, headers }
  );
};

export const config = { path: "/api/portal-auth/*" };
