# Web tạo video affiliate TikTok

Tạo video ngắn 9:16 từ ảnh sản phẩm và prompt: AI viết kịch bản tiếng Việt, tạo clip từ ảnh,
đọc lời thoại, ghép nhạc nền và phụ đề, xuất ra file MP4 sẵn sàng đăng TikTok.

Đây là **giai đoạn 1** của [kế hoạch](https://claude.ai/artifact/RoiY6DjmXS4CVJV8GdzxGE).
Đăng TikTok tự động và module chọn sản phẩm sẽ làm ở các giai đoạn sau.

## Luồng xử lý

1. Nhập tên sản phẩm, thông tin, prompt và 1-9 ảnh trên web.
2. **Kịch bản**: Claude xem ảnh và viết hook, lời thoại 3-5 cảnh, caption, hashtag.
3. **Clip**: mỗi cảnh tạo một clip từ ảnh sản phẩm (fal.ai Kling, hoặc hiệu ứng zoom miễn phí).
4. **Giọng đọc**: Google Cloud TTS hoặc FPT.AI, giọng tiếng Việt.
5. **Ghép**: FFmpeg ghép clip theo độ dài lời thoại, in phụ đề, trộn nhạc nền nhỏ dưới giọng.

Web và worker là hai tiến trình riêng: web nhận yêu cầu, worker xử lý hàng đợi (lưu trong SQLite).
Nếu một bước lỗi, bấm "Tạo lại video": clip đã tạo được giữ lại, không tốn phí lần nữa.

## Chế độ thử (không cần API key)

Để trống các key trong `.env` thì web vẫn chạy hết luồng: kịch bản mẫu, clip zoom từ ảnh, giọng im lặng.
Dùng để kiểm tra cài đặt trước khi tốn tiền API.

| Biến | Giá trị thử | Giá trị thật |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | để trống | key từ console.anthropic.com |
| `VIDEO_PROVIDER` | `slideshow` | `fal` + `FAL_KEY` |
| `TTS_PROVIDER` | `silent` | `google` + `GOOGLE_TTS_API_KEY`, hoặc `fpt` + `FPT_TTS_API_KEY` |

Nhạc nền: chép file `.mp3` **có giấy phép dùng thương mại** vào `data/music/`. Web chọn ngẫu nhiên một bài cho mỗi video.

## Chạy trên máy (phát triển)

Cần Node.js 22 và FFmpeg.

```bash
npm install
cp .env.example .env   # điền key nếu có
npm run dev            # web ở http://localhost:3000
npm run worker         # chạy ở terminal thứ hai
```

## Triển khai lên VPS (Docker)

Tên miền: **https://tiktok.tramsacgan.com**. Cần VPS Ubuntu có Docker, tối thiểu 2 vCPU và 4 GB RAM.

1. Ở nơi quản lý DNS của `tramsacgan.com`, tạo bản ghi **A** tên `tiktok` trỏ về IP của VPS.
2. Mở cổng 80 và 443 trên tường lửa VPS (Caddy dùng để xin chứng chỉ HTTPS tự động).
3. Trên VPS:

```bash
git clone https://github.com/lehoatptit/tiktok-affiliate-video.git
cd tiktok-affiliate-video
cp .env.example .env
nano .env               # đặt APP_PASSWORD, APP_SECRET và các key
mkdir -p data/music     # chép nhạc nền có bản quyền vào đây
docker compose up -d --build
```

Sau vài phút, mở https://tiktok.tramsacgan.com và đăng nhập bằng `APP_USER` / `APP_PASSWORD`.
Caddy tự xin và gia hạn chứng chỉ HTTPS. Web và worker không mở cổng ra ngoài, chỉ Caddy nhận kết nối.

Tạo `APP_SECRET` ngẫu nhiên bằng lệnh `openssl rand -hex 32`. Đừng đổi giá trị này sau khi đã kết nối TikTok.

Dữ liệu (SQLite, ảnh, video) nằm trong `data/`; sao lưu thư mục này là đủ.
Cập nhật code: `git pull && docker compose up -d --build`.

## Kết nối TikTok (gửi video nháp)

Web gửi video vào **hộp thư TikTok** của bạn (chế độ Upload của Content Posting API), bạn mở app,
gắn sản phẩm từ Showcase và bấm đăng. Cách này không cần TikTok duyệt app để đăng công khai,
và là cách duy nhất gắn được link sản phẩm (API không hỗ trợ gắn link).

1. Vào [developers.tiktok.com](https://developers.tiktok.com), tạo app loại Web.
2. Thêm sản phẩm **Login Kit** và **Content Posting API**; scope `user.info.basic`, `video.upload`.
3. Khai báo:
   - Redirect URI: `https://tiktok.tramsacgan.com/api/tiktok/callback`
   - Terms of Service URL: `https://tiktok.tramsacgan.com/terms`
   - Privacy Policy URL: `https://tiktok.tramsacgan.com/privacy`
   - Web/Desktop URL: `https://tiktok.tramsacgan.com` (TikTok có thể yêu cầu xác minh tên miền)
4. Điền `PUBLIC_URL`, `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `APP_SECRET` vào `.env`, khởi động lại.
5. Mở trang **TikTok** trên web, bấm **Kết nối tài khoản TikTok**.

Trước khi app được TikTok duyệt, hãy dùng chế độ Sandbox của TikTok và thêm tài khoản của bạn làm người thử; app chưa duyệt bị giới hạn số người dùng.
TikTok giới hạn 5 video nháp đang chờ trong 24 giờ cho mỗi tài khoản. Token được mã hoá bằng `APP_SECRET` trước khi lưu.

## Tạo hàng loạt, sửa video, kiểm chất lượng

- **Phong cách và máy quay**: chọn trong form (studio, đời thường, UGC, sang trọng...; tiến vào, xoay quanh, cận cảnh...).
- **Nhiều phiên bản**: chọn 2-5 phiên bản để có nhiều video cùng sản phẩm với hook và góc khác nhau (thử A/B).
  Trang loạt video cho tải ZIP gồm tất cả MP4 và file caption. `WORKER_CONCURRENCY` quyết định số video chạy song song.
- **Sửa bằng câu lệnh**: gõ "hook mạnh hơn", "rút ngắn còn 15 giây"... Claude viết lại kịch bản; chỉ những cảnh
  đổi hình ảnh mới tạo lại clip, cảnh giữ nguyên dùng lại. Có thể sửa tay từng cảnh.
- **Kiểm chất lượng tự động** sau mỗi video: thời lượng, âm lượng, khung đen, đứng hình (Đạt / Cảnh báo / Không đạt).
- **Chi phí ước tính** mỗi video, theo giá đặt trong `.env`.

## Chọn sản phẩm (trang Sản phẩm)

1. Xuất danh sách sản phẩm từ Affiliate Center trong app TikTok hoặc công cụ dữ liệu TikTok Shop ra CSV.
2. Nhập CSV ở trang **Sản phẩm**. Nhận tên cột tiếng Việt hoặc tiếng Anh: Tên sản phẩm, Danh mục, Giá,
   Hoa hồng (%), Bán 7 ngày, Bán 30 ngày, Đánh giá, Link, Ghi chú. Chỉ cột tên là bắt buộc.
3. Web tính **điểm số liệu** ngay: hoa hồng mỗi đơn, lượt bán, đà tăng 7 ngày, mức giá, đánh giá.
4. Bấm **AI phân tích** để Claude chấm thêm: hợp làm video dựng từ ảnh không, rủi ro chính sách, góc làm video.
5. Bấm **Tạo video** ở sản phẩm muốn làm: form tạo video được điền sẵn, chỉ cần thêm ảnh.

Web không tự thu thập dữ liệu từ TikTok, vì việc đó vi phạm điều khoản của TikTok.
TikTok Shop Affiliate API có thể nối vào sau nếu tài khoản của bạn được cấp quyền.

## Chi phí tham khảo

Mỗi video 3-5 cảnh. Phần tốn nhất là clip AI, tính theo giây video (xem giá trên fal.ai).
Giảm `CLIP_SECONDS` để giảm chi phí; clip được kéo dài tự động nếu lời thoại dài hơn clip.

## Lưu ý khi đăng TikTok

- Bật nhãn **Nội dung do AI tạo** và **Tiết lộ nội dung thương mại** khi đăng.
- Gắn link sản phẩm trong app TikTok (Thêm liên kết > Sản phẩm), API của TikTok không hỗ trợ việc này.
- Xem kỹ video trước khi đăng: video AI có thể vẽ sai chi tiết sản phẩm, TikTok Shop phạt nội dung gây hiểu lầm.

## Kiểm tra

```bash
npm run typecheck
npm test
```
