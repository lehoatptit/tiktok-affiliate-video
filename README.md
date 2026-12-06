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

Cần VPS Ubuntu có Docker, tối thiểu 2 vCPU và 4 GB RAM.

```bash
git clone https://github.com/lehoatptit/tiktok-affiliate-video.git
cd tiktok-affiliate-video
cp .env.example .env
nano .env               # bắt buộc đặt APP_PASSWORD, điền các key
mkdir -p data/music     # chép nhạc nền vào đây
docker compose up -d --build
```

Web chạy ở cổng 3000, có đăng nhập bằng `APP_USER` / `APP_PASSWORD`.
Nên đặt Nginx hoặc Caddy phía trước để có HTTPS cho tên miền.

Dữ liệu (SQLite, ảnh, video) nằm trong `data/`; sao lưu thư mục này là đủ.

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
