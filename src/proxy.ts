import { NextResponse, type NextRequest } from "next/server";

/**
 * Bảo vệ toàn bộ web bằng mật khẩu (HTTP Basic Auth), vì mỗi video tạo ra đều tốn phí API.
 * Đặt APP_PASSWORD (và tuỳ chọn APP_USER, mặc định "admin") trong .env.
 */
export function proxy(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("Chưa đặt APP_PASSWORD trong .env", { status: 503 });
    }
    return NextResponse.next();
  }
  const user = process.env.APP_USER || "admin";
  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const [u, ...rest] = atob(header.slice(6)).split(":");
    if (u === user && rest.join(":") === password) return NextResponse.next();
  }
  return new NextResponse("Cần đăng nhập", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="tiktok-affiliate-video", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|privacy|terms).*)"],
};
