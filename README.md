# Minato Makoto (Lương Bảo Huy) — Spatial 3D Portfolio

Website portfolio tĩnh của **Lương Bảo Huy (Minato Makoto)** — *Senior Designer · Video Editor · Photographer · Video Producer*, kết hợp sân khấu không gian 3D (`Three.js r128 WebGL + CSS3DRenderer`), bảng dẫn đường cố định của **Witness** và hệ thống xuất bản tĩnh chuẩn Google SEO trên **Eleventy 3**.

## 1. Lệnh chạy & kiểm tra cục bộ

Yêu cầu **Node.js `>= 20`**.

```bash
# Cài đặt dependency theo lockfile
npm ci

# Chạy máy chủ xem trước cục bộ (mặc định http://localhost:8080/)
npm start

# Xóa sạch _site/ và dựng lại toàn bộ bản tĩnh
npm run build

# Kiểm tra cú pháp JS, dữ liệu catalog, hình học thẻ, JSON-LD, sitemap và HTTP
npm run verify
```

Sau khi build, chạy `python scripts/check-portfolio-browser.py` để kiểm tra con lăn, giảm chuyển động, URL canonical khi chuyển trạm và số lần tải player trong Chromium. Phép thử cần Python Playwright và Chromium (`python -m pip install playwright`, `python -m playwright install chromium`). Nội dung player được mô phỏng cục bộ.

Trong vùng sân khấu 3D, một nấc cuộn ngắn chọn trạm liền kề theo hướng lăn. Khi ngừng cuộn, URL và HUD chuyển sang tác phẩm đã chọn rồi camera hoàn tất đường bay. Cuộn liên tục có thể đi qua nhiều trạm. Khung chat, hồ sơ và player giữ thao tác cuộn riêng.

## 2. Bản đồ kiến trúc & nơi chỉnh sửa

| Tác vụ | Nơi sửa chính | Ghi chú |
| :--- | :--- | :--- |
| **Biên tập tác phẩm, hồ sơ, liên hệ, SEO & lời thoại Witness** | `_data/catalog.json` | Nguồn dữ liệu duy nhất cho cả cảnh 3D, 13 trang `/work/<slug>/`, JSON-LD và `sitemap.xml`. Biểu cảm kaomoji nằm riêng trong `witness.dialogueExpressions` để không trộn vào văn bản biên tập/SEO. |
| **Đổi bảng màu, font chữ, kích thước thẻ 3D** | `assets/css/tokens.css` | Chứa biến màu, typography (`Be Vietnam Pro`, `Newsreader`, `IBM Plex Mono`), kích thước thẻ `--node-w` / `--node-h` và shell đọc bài chung (`.page-shell`, `.seo-fallback-shell`). |
| **Sân khấu không gian HUD, dây nối Bezier & thẻ dự án** | `assets/css/stage-nodes.css`, `assets/js/nodes-data.js`, `assets/js/scene-engine.js` | Sân khấu FUI quang học 2.5D nhất quán (trường sao tất định, hành lang Z tinh gọn, poster SVG 5 chuyên ngành, giải khung pinhole tự thích ứng Desktop/Tablet/Mobile không che khuất trạm, chế độ phòng chiếu tĩnh khi xem phim, đường bay khóa đích `C1` và tham số `?t=<giây>` / `?motion=reduced`). |
| **Thanh định danh, danh sách trạm & Sub-HUD Witness** | `assets/css/chrome-hud.css`, `assets/js/subhud-controller.js`, `_includes/layouts/portfolio.njk` | Bố cục khung hội thoại cố định bên phải, 4 nút lựa chọn nhánh và thanh điều hướng `Trước / Bản đồ / Tiếp`. |
| **Mở rộng trang mới (Intro, Blog/News, bài viết)** | `_includes/layouts/base.njk`, `content/` | Tạo file `.njk` hoặc `.md` trong `content/` dùng `layout: layouts/base.njk` (hỗ trợ frontmatter `title`, `description`, `ogType`, `ogImage`, `schema`, `stylesheets`, `scripts`). Trang công khai tự động đi vào `sitemap.xml` mà không nạp Three.js hay khóa cuộn. |
| **Tệp hạ tầng gốc của domain** | `public/` | Chứa `google96fbb76f00681fc4.html` (xác minh Search Console) và `.nojekyll`, được đối chiếu byte/SHA-256 trong `npm run verify`. |
| **Lời nhắc hạng mục kế tiếp** | `legacy/` | Lưu `legacy/mobile.html` và `legacy/blog/` làm mốc tham chiếu cho bước adapt Mobile và dựng mới Blog (không xuất vào `_site/`). |

## 3. Xuất bản & SEO

- Workflow `.github/workflows/build-portfolio.yml` chạy `npm ci` → `npm run build` → `npm run verify` trên nhánh `codex/portfolio-rebuild`, `main` và Pull Request; bước upload artifact và deploy GitHub Pages chỉ kích hoạt trên nhánh `main`.
- Năm dự án YouTube đủ metadata công khai đang xuất schema `VideoObject`; sáu dự án Google Drive xuất `CreativeWork` cho tới khi xác nhận quyền phát/thumbnail khách và `uploadDate` thực tế rồi bật `video.exportVideoObject: true` trong `_data/catalog.json`.
- Xem chi tiết nguồn mã nguồn mở và mã nội bộ tái sử dụng tại `THIRD_PARTY_NOTICES.md`.
