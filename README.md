# tacnghiep.dev: mã chạy trên máy người dùng

Kho này công bố nguyên văn mã mà trang tacnghiep.dev gửi xuống trình duyệt của người dùng, kèm mã băm SHA-256 của từng tệp, để ai cũng đối chiếu được mã đang chạy với mã đã công bố.

Tác nghiệp là sổ tay công việc phi lợi nhuận. Từ ngày 13/12/2026, nội dung tài khoản cá nhân được mã hóa AES-256-GCM trên máy chủ, bằng một khóa riêng cho từng tài khoản do máy chủ giữ. Cách này cho phép người dùng nối Claude vào sổ tay của mình. Đổi lại, đây không còn là mã hóa đầu cuối: bên vận hành máy chủ về kỹ thuật có thể mở được dữ liệu. Tệp `client/e2ee.js` chỉ còn dùng để chuyển một lần các tài khoản cũ sang cách mới.

## Kho này chứng minh được gì

- Mã giao diện người dùng thường thấy đúng như đã công bố ở đây, nếu `verify.mjs` báo khớp.
- Mỗi phiên bản là một lần cập nhật kho, có lịch sử. Phiên bản mới mà không cập nhật kho thì `verify.mjs` báo không khớp.

## Kho này không chứng minh được gì

- Người giữ mã nguồn vẫn phát hành được phiên bản mới, kể cả phiên bản xấu. Mã băm công khai giúp phát hiện thay đổi, không ngăn được thay đổi.
- Mã máy chủ không nằm ở đây. Việc mã hóa dữ liệu cá nhân, và điều bên vận hành nói về máy chủ (chỉ lưu mã băm có khóa của Gmail, không lưu họ tên hay lần đăng nhập, bên quản trị chỉ thấy con số tổng), là cam kết, không tự kiểm chứng được từ bên ngoài.
- Mã băm Gmail chống việc đọc ra danh sách Gmail, nhưng người nắm máy chủ mà đã biết sẵn một địa chỉ thì vẫn kiểm tra được địa chỉ đó có tài khoản hay không.
- Cloudflare (hạ tầng) và Google (đăng nhập) vẫn thấy lượt truy cập, đăng nhập và địa chỉ mạng theo chính sách của họ.
- Trang có thể phát cho từng người một bản khác nhau. Chạy `verify.mjs` chỉ cho biết bản phát cho máy của bạn lúc chạy.

## Cách đối chiếu

Cần Node.js 18 trở lên.

```
node verify.mjs
```

Công cụ tải `https://tacnghiep.dev/minh-bach.json` và từng tệp tại `https://tacnghiep.dev/ma-nguon/<tên tệp>`, tính mã băm và so với `SHA256SUMS` trong kho. Trang `/ma-nguon/` phát đúng các byte mà trang làm việc dùng, dạng chữ thuần để đọc được.

Không muốn chạy công cụ thì có thể tự làm: tải tệp, tính SHA-256 (ví dụ `sha256sum`), so với dòng tương ứng trong `SHA256SUMS`. Mã băm gộp (dòng `root` trong `minh-bach.json`) cũng được in ở mục "Tự kiểm chứng" trên trang https://tacnghiep.dev/bao-mat.

## Nội dung kho

- `client/`: mã do dự án viết, chạy trong trình duyệt.
- `SHA256SUMS`: mã băm từng tệp. Các dòng `ocr/` là bộ nhận dạng chữ tesseract.js của bên thứ ba, chỉ kê mã băm, không chép vào kho.
- `minh-bach.json`: cùng nội dung, dạng trang đang công bố.
- `verify.mjs`: công cụ đối chiếu.
- `.github/workflows/dong-bo.yml`: công cụ cập nhật kho từ trang đang chạy. Chạy tay ở tab Actions với mã băm gộp đang công bố; chỉ ghi vào kho khi mọi mã băm khớp.

Liên hệ: tacnghiepdev@gmail.com
