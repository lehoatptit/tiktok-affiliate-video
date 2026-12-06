import Icon from "@/components/Icon";
import LiveGrid from "@/components/LiveGrid";
import PageHeader from "@/components/PageHeader";
import { config } from "@/lib/config";
import { getStats, listProjects } from "@/lib/db";

export const dynamic = "force-dynamic";

const ACTIONS = [
  { href: "/batch", icon: "layers", color: "linear-gradient(135deg,#ff3d6e,#e11d74)", title: "Tạo hàng loạt", text: "Mỗi dòng prompt thành một video, chạy song song." },
  { href: "/create", icon: "bag", color: "linear-gradient(135deg,#8b5cf6,#6d28d9)", title: "Video bán hàng", text: "Ảnh sản phẩm thành video có lời thoại, phụ đề, nhạc." },
  { href: "/products", icon: "chart", color: "linear-gradient(135deg,#0ea5e9,#2563eb)", title: "Chọn sản phẩm", text: "AI chấm điểm sản phẩm xu hướng, hoa hồng tốt." },
  { href: "/characters", icon: "user", color: "linear-gradient(135deg,#f59e0b,#ea580c)", title: "Nhân vật", text: "Lưu gương mặt để dùng lại trong nhiều video." },
];

export default function Dashboard() {
  const s = getStats();
  const recent = listProjects(12);
  const testMode = config.videoProvider !== "fal" || !config.anthropicKey;
  return (
    <>
      <PageHeader title="Tổng quan" sub="Studio tạo video affiliate TikTok bằng AI">
        <a className="button" href="/batch">
          <Icon name="plus" size={16} /> Tạo video
        </a>
      </PageHeader>
      <div className="container">
        {testMode && (
          <div className="card" style={{ marginBottom: 20, borderColor: "#5b4a1d", background: "#1c1a12" }}>
            <b>Đang ở chế độ thử nghiệm.</b>{" "}
            <span className="muted">
              Video được dựng từ ảnh và chưa có AI thật. Vào <a href="/settings">Cài đặt</a> để nhập API key Claude, fal.ai và giọng đọc.
            </span>
          </div>
        )}
        <div className="stats">
          <div className="stat">
            <div className="k">Tổng video</div>
            <div className="v">{s.total}</div>
            <div className="s">{s.today} video hôm nay</div>
          </div>
          <div className="stat">
            <div className="k">Đã xong</div>
            <div className="v" style={{ color: "#6ee7a0" }}>{s.done}</div>
            <div className="s">{s.qcFail} không đạt kiểm tra</div>
          </div>
          <div className="stat">
            <div className="k">Đang chạy</div>
            <div className="v" style={{ color: "#fcd34d" }}>{s.running}</div>
            <div className="s">{config.workerConcurrency} video song song</div>
          </div>
          <div className="stat">
            <div className="k">Lỗi</div>
            <div className="v" style={{ color: "#ff8a8a" }}>{s.failed}</div>
            <div className="s">
              <a href="/library?status=failed">Xem và chạy lại</a>
            </div>
          </div>
          <div className="stat">
            <div className="k">Chi phí tháng này</div>
            <div className="v">${s.costMonth.toFixed(2)}</div>
            <div className="s">ước tính</div>
          </div>
        </div>

        <div className="actions">
          {ACTIONS.map((a) => (
            <a key={a.href} href={a.href} className="action">
              <span className="ic" style={{ background: a.color }}>
                <Icon name={a.icon} />
              </span>
              <div>
                <b>{a.title}</b>
                <span>{a.text}</span>
              </div>
            </a>
          ))}
        </div>

        <div className="row" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Video gần đây</h2>
          <span className="spacer" />
          <a href="/library">Mở thư viện →</a>
        </div>
        <LiveGrid initial={recent} limit={12} />
      </div>
    </>
  );
}
