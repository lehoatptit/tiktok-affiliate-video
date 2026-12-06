import PageHeader from "@/components/PageHeader";
import TikTokAccounts from "@/components/TikTokAccounts";
import { listAccounts, tiktokConfig } from "@/lib/tiktok";

export const dynamic = "force-dynamic";

export default async function TikTokPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const q = await searchParams;
  const cfg = tiktokConfig();
  let accounts: ReturnType<typeof listAccounts> = [];
  let dbError = "";
  try {
    accounts = listAccounts();
  } catch (e) {
    dbError = e instanceof Error ? e.message : String(e);
  }

  return (
    <>
      <PageHeader
        title="Đăng TikTok"
        sub="Kết nối kênh, gửi video vào hộp thư nháp để gắn sản phẩm và đăng"
      />
      <div className="container">
        <div className="card" style={{ maxWidth: 760 }}>
          {q.connected && (
            <p style={{ color: "#6ee7a0" }}>Đã kết nối tài khoản.</p>
          )}
          {q.error && <p className="error">Kết nối thất bại: {q.error}</p>}
          {dbError && <p className="error">{dbError}</p>}

          {!cfg.ready ? (
            <p className="error">
              Chưa cấu hình TikTok. Điền TIKTOK_CLIENT_KEY,
              TIKTOK_CLIENT_SECRET, PUBLIC_URL và APP_SECRET trong .env (xem
              README).
            </p>
          ) : (
            <p>
              <a className="button" href="/api/tiktok/connect">
                Kết nối tài khoản TikTok
              </a>
            </p>
          )}

          <TikTokAccounts initial={accounts} />

          <h2 style={{ marginTop: 24 }}>Cách hoạt động</h2>
          <ol className="muted">
            <li>
              Web gửi video vào <b>hộp thư TikTok</b> của bạn dưới dạng nháp,
              không tự đăng công khai.
            </li>
            <li>
              Mở app TikTok, bấm vào thông báo, gắn sản phẩm từ Showcase, bật
              nhãn AI và tiết lộ nội dung thương mại, rồi đăng.
            </li>
            <li>
              TikTok giới hạn 5 video nháp đang chờ trong 24 giờ cho mỗi tài
              khoản.
            </li>
          </ol>
        </div>
      </div>
    </>
  );
}
