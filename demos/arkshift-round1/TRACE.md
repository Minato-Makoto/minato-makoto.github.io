# Arkshift · Round 1

Đây là demo độc lập cho bước duyệt layout trên máy cá nhân. Round 1 dựng giao diện, Round 2 chỉnh vị trí trong Studio, Round 3 mới dùng bố cục đã duyệt để cập nhật site rebuild.

## Dùng Studio

1. Chạy **Open-Studio.cmd** trên Windows với Python 3. Trình duyệt sẽ mở [Studio cục bộ](http://127.0.0.1:8091/). Giữ cửa sổ lệnh mở trong lúc chỉnh. Nhấn Ctrl+C trong cửa sổ lệnh khi xong.
2. Dùng cửa sổ rộng trên 960 px. Lăn chuột trên bản đồ để zoom theo con trỏ và kéo nền để di chuyển. Phím **0** hoặc nút phần trăm đưa các thẻ về vừa màn hình. Phím **+** và **−** chỉnh zoom theo tâm. Di chuột để xem lửa, bấm thẻ để vào Node HUD. Các phím mũi tên chuyển trạm. Esc trở về bản đồ sau khi đóng trình phát.
3. Nhấn **Tab** hoặc bấm **Studio**. Giữ **Alt** rồi kéo thẻ, khung phim hoặc hai cánh. Có thể bật **Kéo HUD** để kéo liên tục. Kéo thanh tiêu đề Studio hoặc bấm nút ⇄ để tránh che phần cần chỉnh.
4. Chỉnh số chính xác ở **Bản đồ**, **Main**, **2 cánh** và **FX**. Khung phim và hai cánh dùng chung bố cục cho mọi trạm. Mỗi thẻ có tọa độ, chiều rộng và tỉ lệ riêng. Có thể thêm ghi chú.
5. Bấm **Save** hoặc **Ctrl+S** để ghi đè một tệp `layout.json` cạnh `studio.py`. **Load** đọc lại tệp này. Studio tự nạp khi mở lại. **Mặc định** chỉ đặt lại bản đang chỉnh cho tới khi bấm Save.

Để đối chiếu ở Round 3, mở đúng kích thước cửa sổ đã lưu. Tệp giữ toàn bộ cấu hình bản đồ và HUD, trạm đang mở, kích thước viewport, DPR và các hình chữ nhật đo bằng CSS pixel của màn hình đang xem. Khung gốc là 1600 × 900. Thẻ có thể di chuyển ra ngoài khung. Save ghi cả góc nhìn và mức zoom đang dùng. Khung chính dịch từ tâm, hai cánh dịch từ mép ngoài tương ứng. Cửa sổ từ 960 px trở xuống chuyển sang dạng cuộn.

## Quan sát thiết kế

| Nguồn đã xem | Điều áp dụng trong demo |
| --- | --- |
| [Spidey Tracker](https://spideytracker.net/) · bản đồ, hover, zoom vào khu vực và chi tiết | Thẻ được chọn bay từ vị trí thực của nó. Bản đồ mờ phía sau vẫn giữ tâm tại trạm. |
| [Aura Clash](https://aura-clash-ui.vercel.app/gallery/) · Unleash khi hover, giữ và nhả | Lõi sáng có viền lửa nhiều lớp, chừa diện tích cho hình và tiêu đề. |
| [Sakuga VFX](https://sakuga-vfx.vercel.app/gallery/) · Cut-In và khung hình sau hiệu ứng | Vệt chém ngắn lúc vào trạm, dây nối tới cổng rồi mở hai cánh. |
| [Persona Central](https://personacentral.com/p3r-interview-menu-ui/) · Menu, System, Equip, Map | Chữ nghiêng, mảng lớn tràn mép, tương phản mạnh ở điểm chọn và phím lệnh nằm sát rìa. |
| Logo Minato Makoto trên headbar | Thẻ 00 và HUD hồ sơ cùng dùng `mark.svg`. |

[Trang chính thức P3R](https://persona.atlus.com/p3r/) dừng ở xác nhận tuổi. Phần đối chiếu P3R dùng ảnh tĩnh trong bài phỏng vấn. [Active Theory](https://activetheory.net/work) báo trình duyệt không được hỗ trợ khi kiểm tra.

## Dữ liệu và hiệu ứng

- Server đọc `../../_data/catalog.json`. Ảnh xem trước trong `stills/` lấy từ 5 video YouTube và 6 video Drive của dự án. Thẻ 00 dùng logo, thẻ 04 dùng SVG chiến dịch. Khi thêm dự án ở cuối danh mục theo cùng cấu trúc, Studio phân bổ thẻ lên sáu nhánh mở rộng và giữ vị trí cũ theo ID. Thêm ảnh JPG có tên là mã thẻ trong `stills/`. Thẻ mới dùng logo khi chưa có ảnh. Phông chữ Google Fonts và trình phát ngoài cần mạng.
- Witness dùng bốn nút chọn theo kịch bản và dữ liệu có sẵn của dự án. Bấm lời thoại đang chạy để hiển thị hết.
- Hiệu ứng kế thừa từ demo trước với [Aura Clash UI](https://github.com/finktheartist/aura-clash-ui) và [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx). Xem [giấy phép MIT](LICENSE-effects.txt).
