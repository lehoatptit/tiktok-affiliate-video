export const metadata = { title: "Chính sách quyền riêng tư" };

export default function Privacy() {
  return (
    <article className="card" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: 22 }}>Chính sách quyền riêng tư</h1>
      <p>
        Ứng dụng này là công cụ nội bộ để chủ tài khoản tạo video sản phẩm và gửi video nháp lên tài khoản TikTok của chính họ.
      </p>
      <h2>Dữ liệu thu thập từ TikTok</h2>
      <ul>
        <li>Mã định danh tài khoản (open_id), tên hiển thị và ảnh đại diện, để hiển thị tài khoản đã kết nối.</li>
        <li>Access token và refresh token, được mã hoá trước khi lưu, chỉ dùng để tải video lên hộp thư TikTok khi người dùng bấm gửi.</li>
      </ul>
      <h2>Cách sử dụng</h2>
      <p>
        Dữ liệu chỉ dùng để tải video do người dùng tạo lên tài khoản TikTok của họ dưới dạng nháp. Ứng dụng không đọc video,
        bình luận hay người theo dõi, không bán hoặc chia sẻ dữ liệu cho bên thứ ba.
      </p>
      <h2>Lưu trữ và xoá</h2>
      <p>
        Dữ liệu lưu trên máy chủ riêng của chủ ứng dụng. Người dùng có thể ngắt kết nối bất cứ lúc nào trong trang TikTok
        của ứng dụng; token sẽ bị xoá ngay. Người dùng cũng có thể thu hồi quyền trong cài đặt TikTok.
      </p>
      <p className="muted">Cập nhật: 06/12/2026</p>
    </article>
  );
}
