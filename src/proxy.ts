import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = new Set(["/privacy", "/terms"]);

/** Chuyển tiếp yêu cầu, kèm đường dẫn để layout biết trang nào cần menu. */
function pass(request: NextRequest) {
  const h = new Headers(request.headers);
  h.set("x-pathname", request.nextUrl.pathname);
  return NextResponse.next({ request: { headers: h } });
}

/**
 * Bảo vệ toàn bộ web bằng mật khẩu (HTTP Basic Auth), vì mỗi video tạo ra đều tốn phí API.
 * Đặt APP_PASSWORD (và tuỳ chọn APP_USER, mặc định "admin") trong .env.
 * /privacy và /terms để công khai vì TikTok yêu cầu khi đăng ký app.
 */
export function proxy(request: NextRequest) {
  if (PUBLIC.has(request.nextUrl.pathname)) return pass(request);
  const password = process.env.APP_PASSWORD;
  if (!password) {
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("Chưa đặt APP_PASSWORD trong .env", { status: 503 });
    }
    return pass(request);
  }
  const user = process.env.APP_USER || "admin";
  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const [u, ...rest] = atob(header.slice(6)).split(":");
    if (u === user && rest.join(":") === password) return pass(request);
  }
  return new NextResponse("Cần đăng nhập", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="aff-studio", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
