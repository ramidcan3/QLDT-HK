# Web Quy tắc phường Hòa Khánh – hướng dẫn cài đặt và sử dụng

Web riêng để quản lý vụ việc vi phạm trật tự xây dựng, hạ tầng, nhà ở và đất đai trên địa bàn phường Hòa Khánh. Web tách hẳn khỏi bản đồ số của Trung tâm: kho GitHub riêng, Google Sheet riêng, tài khoản riêng.

**Bản đồ** (đầu trang)
- Nền Google: Vệ tinh, Giao thông, Địa hình.
- Nút ◎ định vị GPS.
- Ranh phường, đường TTQLHT, cầu, cọc Km, điểm PCTT; kiệt, hẻm OpenStreetMap.

**Vụ việc**
- Ghi tại vị trí chạm trên bản đồ hoặc vị trí GPS.
- Các bước xử lý có hạn tự tính: Đ85 – 35/120 ngày, 05 ngày; Đ87.2 – 03 ngày.
- Ảnh hiện trường lưu trên Google Drive.

**Nhiệm vụ và theo dõi**
- Nhiệm vụ: hạn, người phụ trách, gắn vụ việc.
- Danh sách đến hạn 14 ngày.

**Tra cứu**
- Tính mức phạt.
- Nội dung hành vi.
- Nguyên văn NĐ 339/2026, NĐ 123/2024, NĐ 281/2026.

## Tệp trong kho

| Tệp | Nội dung |
|---|---|
| `index.html` | Trang web |
| `config.js` | Địa chỉ máy chủ Apps Script (dán URL /exec vào đây) |
| `app/` | Mã và dữ liệu: `qt_app.js` (bản đồ, vụ việc, nhiệm vụ), `qt_tinh_phat.js` (tính phạt), `noi_dung_hv.js`, `van_ban.js` + `van_ban.json` (nguyên văn nghị định), `hoa_khanh.json` (ranh phường, đường, PCTT), `osm_hk.json` (kiệt, hẻm), `qt.css` |
| `Code.gs` | Mã máy chủ, dán vào Apps Script (không chạy trên GitHub) |

## Cài đặt lần đầu

### 1. Máy chủ dữ liệu (Google Apps Script)
1. Vào Google Drive, tạo **Google Trang tính mới**, đặt tên ví dụ `Quy tac phuong Hoa Khanh`.
2. Chọn **Tiện ích mở rộng → Apps Script**. Xóa nội dung mẫu, dán toàn bộ `Code.gs`, rồi bấm 💾 Lưu.
3. Ở ô chọn hàm trên thanh công cụ, chọn **khoiTaoHeThong**, rồi bấm **▶ Chạy**.
   - Khi Google hỏi quyền, chọn tài khoản → **Nâng cao** → **Đi tới … (không an toàn)** → **Cho phép**. Đây là mã của chính anh nên Google cảnh báo như vậy.
   - Chạy xong, Sheet có các trang `NguoiDung`, `QT_VuViec`, `QT_NhiemVu`, `QT_LichSu`, `TaoTaiKhoan`; trên Drive có thư mục `AnhQuyTac`.
4. Quay lại Google Sheet, tải lại trang (F5). Menu **⚖ Quy tắc phường** xuất hiện. Chọn **2. Thêm / đặt lại mật khẩu người dùng** để tạo tài khoản.
   - Tài khoản đầu tiên nên có vai trò `admin`.
   - Tạo nhiều người một lúc: điền vào trang `TaoTaiKhoan`, rồi chọn mục **4** trong menu. Mật khẩu tự xóa khỏi trang sau khi tạo.
5. Chọn **Triển khai → Tác vụ triển khai mới**, bấm ⚙ chọn **Ứng dụng web**:
   - Thực thi dưới quyền: **Tôi**
   - Người có quyền truy cập: **Bất kỳ ai**

   Bấm **Triển khai**, rồi chép **URL ứng dụng web** (đuôi `/exec`).
6. Mở `config.js` trên GitHub, bấm ✏️, dán URL vào giữa hai dấu nháy của `window.QT_API_URL = ''`, rồi **Commit changes**.

### 2. Bật trang web (GitHub Pages)
1. Vào kho, chọn **Settings → Pages**.
2. Ở mục Source chọn **Deploy from a branch**, Branch chọn **main**, thư mục **/(root)**, rồi bấm **Save**.
3. Chờ 1–2 phút, web chạy ở địa chỉ **https://ramidcan3.github.io/QLDT-HK/** (hiện ở đầu trang Pages).

## Vai trò

| Vai trò | Làm được |
|---|---|
| Chưa đăng nhập | Xem bản đồ nền, tính phạt, nội dung hành vi, nguyên văn. Không thấy vụ việc, nhiệm vụ, ảnh. |
| `can_bo` (Cán bộ) | Xem, ghi vụ việc, đánh dấu bước xử lý, thêm ảnh, giao và cập nhật nhiệm vụ; sửa vụ việc do mình ghi. |
| `quan_ly` (Quản lý), `admin` (Quản trị) | Như trên, thêm: sửa mọi vụ việc; xóa vụ việc, nhiệm vụ, ảnh. Vụ việc bị xóa chỉ ẩn đi, vẫn còn trong Sheet và nhật ký. |

Khóa hoặc đổi mật khẩu tài khoản: dùng menu **⚖ Quy tắc phường** trong Google Sheet.

## Bảo mật
- Kho GitHub công khai nên ai cũng đọc được mã nguồn, nhưng trong mã không có dữ liệu hay mật khẩu nào.
- Vụ việc, tên đối tượng, ảnh nằm trong Google Sheet, Drive của anh. Máy chủ chỉ trả về cho người đã đăng nhập.
- Mật khẩu lưu dạng mã hóa. Sai mật khẩu 5 lần thì tài khoản bị khóa 10 phút. Phiên đăng nhập có hiệu lực 30 ngày.
- Ảnh trên Drive để chế độ "ai có đường dẫn đều xem được" để hiện được trên web; đường dẫn chỉ hiện với người đã đăng nhập.

## Cập nhật về sau
- **Sửa web:** sửa tệp trên GitHub, rồi commit. Web tự cập nhật sau 1–2 phút (nhấn Ctrl + F5).
- **Sửa máy chủ:**
  1. Dán đè `Code.gs` mới.
  2. Chọn **Triển khai → Quản lý bản triển khai**, bấm ✏️, chọn **Phiên bản: Bản mới**, rồi bấm **Triển khai**.
  3. Giữ nguyên URL; không tạo bản triển khai mới.
- **Cập nhật kiệt, hẻm:** mở Overpass Turbo với truy vấn `[out:json][timeout:120];way["highway"](16.0211,108.0840,16.0895,108.1789);out geom;`, chọn **Xuất → GeoJSON → tải về**, gửi Claude cắt theo ranh phường, rồi thay `app/osm_hk.json`.

## Link mở sẵn một vụ việc
`https://ramidcan3.github.io/QLDT-HK/?vv=VV-20261201-001`: gửi cho cán bộ đã đăng nhập.

## Tra theo mô tả vụ việc (thêm 01/12/2026)
- Mục **Tra theo mô tả** (thanh trên cùng): gõ sự việc bằng lời thường, trang tìm hành vi gần nhất trong 54 hành vi của phần tính phạt và các khoản, điểm nguyên văn gần nhất trong NĐ 339/2026, NĐ 123/2024, NĐ 281/2026.
- Ghi diện tích (m², ha), "công ty"/"tổ chức", "đang xây"/"đã xong" → bấm **Tính mức phạt** sẽ điền sẵn.
- Từ ngữ hiện trường được quy đổi sang từ trong nghị định bằng bảng `SYN` trong `app/tim_hanh_vi.js`; thêm cách nói mới vào bảng này.
- Vỉa hè, lòng đường, quảng cáo, rác: trang báo là chưa có nghị định tương ứng.

## Khi sửa file trên GitHub
Sau khi sửa file trong thư mục `app/`, đổi số `?v=...` ở các dòng `<script>`, `<link>` trong `index.html` (ví dụ tăng thêm 1) để trình duyệt của mọi người tải bản mới ngay.

## Lớp dữ liệu IOC Đà Nẵng (chuẩn bị 02/12/2026)
- Nguồn: Bản đồ số tổ dân phố phường Hòa Khánh, https://ioc.danang.gov.vn/hoakhanh.
- Khi có tệp `app/ioc_hk.json`, bản đồ tự thêm các lớp: **Tổ dân phố** (bật sẵn, nhãn hiện khi phóng to), **Sử dụng đất**, **Giao thông**, **Điểm ngập**, **Tài nguyên cơ sở**. Chưa có tệp thì trang chạy như cũ.
- Bấm một điểm trên bản đồ: hiện tổ dân phố và loại đất tại điểm đó; đất nông nghiệp thì nhắc xét thêm hành vi chuyển mục đích (Đ8, Đ10 NĐ 123).
- Ghi vụ việc mới: ô địa chỉ tự điền "Tổ dân phố …", khung bên ghi loại đất.
- Tạo tệp: lưu phản hồi thô của từng truy vấn IOC vào một thư mục (`todanphogeojson.json`, `todanpho.json`, `sudungdat.json`, `giaothong.json`, `diemngap.json`, `tainguyencoso.json`), rồi chạy `python3 tools/ioc_import.py <thư mục>`.
- Không đưa họ tên, số điện thoại cán bộ tổ dân phố vào tệp (kho GitHub công khai); công cụ tự bỏ các trường này.
- Loại đất theo IOC chỉ để tham khảo; lập hồ sơ phải đối chiếu hồ sơ địa chính.
