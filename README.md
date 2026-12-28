# Minato Makoto (Lương Bảo Huy) — Spatial 3D Portfolio

Website portfolio tĩnh của **Lương Bảo Huy (Minato Makoto)** — *Senior Designer · Video Editor · Photographer · Video Producer*, dùng bản đồ Arkshift bằng CSS 3D, hiệu ứng WebGL và Canvas 2D, cùng bảng hội thoại **Witness** ở mỗi trạm. **Eleventy 3** sinh HTML và metadata cho từng đường dẫn.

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

Sau khi build, chạy `python scripts/check-portfolio-browser.py` để kiểm tra con lăn, bàn phím, giảm chuyển động, vị trí player trên màn hình cảm ứng, số lần tải player và độ khớp metadata giữa điều hướng nội bộ với HTML tĩnh trong Chromium. Phép thử cần Python Playwright và Chromium (`python -m pip install playwright`, `python -m playwright install chromium`). Nội dung player được mô phỏng cục bộ.

Trên màn hình rộng hơn 960 px, cuộn để thu phóng bản đồ và kéo để di chuyển. Khi đã vào trạm, cuộn để chuyển tác phẩm. Cuộn ngược từ trạm 00 để về bản đồ. Khung chat, hồ sơ và player giữ thao tác cuộn riêng. Trên màn hình hẹp, cuộn dọc để xem các bảng và dùng thanh điều hướng để chuyển trạm.

## 2. Bản đồ kiến trúc & nơi chỉnh sửa

| Tác vụ | Nơi sửa chính | Ghi chú |
| :--- | :--- | :--- |
| **Biên tập tác phẩm, hồ sơ, liên hệ, SEO & lời thoại Witness** | `_data/catalog.json` | Nguồn dữ liệu duy nhất cho cả cảnh 3D, 13 trạm chính `/work/<slug>/`, JSON-LD và `sitemap.xml`. Biểu cảm kaomoji nằm riêng trong `witness.dialogueExpressions` để không trộn vào văn bản biên tập/SEO. |
| **Bảng màu, kiểu chữ và trang đọc** | `assets/css/tokens.css` | Barlow Condensed, Be Vietnam Pro, Newsreader, IBM Plex Mono và giao diện đọc tĩnh. |
| **Trạm 01 · Blueprint** | `_data/catalog.json`, `_includes/blueprint.njk`, `assets/js/blueprint.js`, `assets/css/blueprint.css` | Đề tài điện ảnh *Giữa hai lần bấm máy* với 3 cặp khung dọc `3:4` đặt cạnh nhau (`Gemini` bên trái · `GPT` bên phải) qua ba cấp viết (`Default`, `Kỹ thuật`, `Living Prompt`). Khi bổ sung ảnh đối chiếu từ GPT (`960×1280`, tỉ lệ `3:4`), chỉ cần điền đường dẫn `/assets/images/arkshift/set-*-gpt.webp` vào `nodes[1].dossier.examples[*].images.gpt` trong `_data/catalog.json` để cả thẻ tổng quan, hộp thoại so sánh và lớp SEO tĩnh tự động hiển thị. Hồ sơ VIB được lưu riêng tại đường dẫn cũ qua `_data/archiveVib.json` và `content/brand-archive.njk`. |
| **Intro và điều hướng** | `assets/js/intro-gate.js`, `assets/css/stage-nodes.css`, `assets/css/chrome-hud.css` | Màn hình mở đầu có một nút `Start` (hoặc nhấn Enter). Mưa mã trong `assets/js/code-rain.js` dùng chung với bìa Trạm 00. Dùng `?intro=0` để bỏ qua hoặc nút `Intro` để mở lại. Ở Trạm 00, chọn `Xem tác phẩm` để xem Witness hướng dẫn chuyển trạm. |
| **Hệ nhận diện thương hiệu & Trạm 00** | `assets/favicon.svg`, `assets/images/arkshift/mark.svg`, `assets/images/arkshift/node-00-icon.svg`, `assets/images/arkshift/node-00-stage.svg` | Monogram `M` toàn site tách tầng chi tiết theo pixel-footprint (`16px` → `120px`) và biểu trưng/stage `16:9` thiết kế riêng cho Node 00 (Lương Bảo Huy). |
| **Bản đồ, lọc nhóm vai trò, HUD & hiệu ứng** | `assets/css/stage-nodes.css`, `assets/js/nodes-data.js`, `assets/js/scene-engine.js`, `assets/js/arkshift-fx.js` | Bố cục gốc 2552×1320, thanh lọc 5 nhóm chuyên môn, xem trước trạm hai chiều trên thanh đáy và định tâm nhanh Trạm 00 (`H`). Đồng bộ mặc định với cài đặt giảm chuyển động của hệ điều hành, kèm nút `FX` trên thanh đỉnh để bật/giảm hiệu ứng trực tiếp trong phiên xem (hoặc dùng `?motion=full` / `?motion=reduced`, và `?poster=1` để xem ảnh bìa trước trên trang phim). |
| **Thanh điều hướng và Witness** | `assets/css/chrome-hud.css`, `assets/js/subhud-controller.js`, `_includes/layouts/portfolio.njk` | Bốn nút 2×2 cho mỗi trạm. Ở trạm 00, bảng trái hiển thị kỹ năng và nút Mở hồ sơ hiển thị lịch sử làm việc trên khung chính. |
| **Metadata và JSON-LD** | `eleventy.config.mjs`, `_includes/layouts/base.njk`, `content/catalog-data.js.njk` | Hàm `portfolioHead` cấp dữ liệu cho cả HTML tĩnh và điều hướng nội bộ. |
| **Mở rộng trang mới (Intro, Blog/News, bài viết)** | `_includes/layouts/base.njk`, `content/` | Tạo file `.njk` hoặc `.md` trong `content/` dùng `layout: layouts/base.njk` (hỗ trợ frontmatter `title`, `description`, `ogType`, `ogImage`, `schema`, `stylesheets`, `scripts`). Trang công khai tự động đi vào `sitemap.xml` mà không nạp mã sân khấu hay khóa cuộn. |
| **Tệp hạ tầng gốc của domain** | `public/` | Chứa `google96fbb76f00681fc4.html` (xác minh Search Console) và `.nojekyll`, được đối chiếu byte/SHA-256 trong `npm run verify`. |
| **Lời nhắc hạng mục kế tiếp** | `legacy/` | Lưu `legacy/mobile.html` và `legacy/blog/` làm mốc tham chiếu cho bước adapt Mobile và dựng mới Blog (không xuất vào `_site/`). |

## 3. Xuất bản & SEO

- Workflow `.github/workflows/build-portfolio.yml` chạy `npm ci` → `npm run build` → `npm run verify` trên nhánh `codex/portfolio-rebuild`, `main` và Pull Request; bước upload artifact và deploy GitHub Pages chỉ kích hoạt trên nhánh `main`.
- Năm dự án YouTube đủ metadata công khai đang xuất schema `VideoObject`; sáu dự án Google Drive xuất `CreativeWork` cho tới khi xác nhận quyền phát/thumbnail khách và `uploadDate` thực tế rồi bật `video.exportVideoObject: true` trong `_data/catalog.json`.
- Xem chi tiết nguồn mã nguồn mở và mã nội bộ tái sử dụng tại `THIRD_PARTY_NOTICES.md`.
