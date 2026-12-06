export const metadata = { title: "Điều khoản sử dụng" };

export default function Terms() {
  return (
    <article className="card" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: 22 }}>Điều khoản sử dụng</h1>
      <p>
        Ứng dụng là công cụ nội bộ, chỉ người được chủ ứng dụng cấp mật khẩu mới dùng được. Người dùng tự chịu trách nhiệm
        về nội dung video tạo ra và đăng lên TikTok.
      </p>
      <ul>
        <li>Video không được mô tả sai sản phẩm, không hứa hẹn công dụng y tế hay thông tin sai sự thật.</li>
        <li>Video do AI tạo phải được gắn nhãn nội dung AI; video quảng cáo phải bật tiết lộ nội dung thương mại.</li>
        <li>Người dùng tuân thủ Điều khoản dịch vụ, Nguyên tắc cộng đồng và chính sách TikTok Shop của TikTok.</li>
        <li>Chỉ sử dụng hình ảnh và nhạc mà người dùng có quyền sử dụng.</li>
      </ul>
      <p>Ứng dụng chỉ gửi video vào hộp thư TikTok dưới dạng nháp; người dùng tự xem lại và quyết định đăng.</p>
      <p className="muted">Cập nhật: 06/12/2026</p>
    </article>
  );
}
