# Lịch gác

Trang xem lịch trực ban, chạy hoàn toàn tĩnh trên GitHub Pages.

- **Mọi người**: mặc định chỉ thấy lịch hôm nay. Bấm **Mở rộng** để xem hôm qua và 5 ngày tới.
- Nút **Tối / Sáng** đổi giao diện. Lựa chọn được nhớ trên máy.
- Mục **Phạt**: xem người bị phạt, ngày bắt đầu, thời gian và ngày kết thúc. Đóng phạt (1 ngày = 15.000đ, 1 tuần = 70.000đ) rồi hiện mã QR MoMo.

## Tự động cập nhật danh sách phạt

Không cần xuất `data.js` thủ công. Admin có thể cho trang tự ghi `phat.json` lên GitHub, GitHub Pages build lại sau khoảng 1 phút.

1. Vào https://github.com/settings/personal-access-tokens/new tạo **Fine-grained token**.
2. Repository access: **Only select repositories** → `hoangpp1512/lich-gac`.
3. Repository permissions → **Contents: Read and write**. Các quyền khác để mặc định.
4. Tạo token, copy chuỗi `github_pat_...`.
5. Trên web: **Đăng nhập** admin → tab **Phạt** → dán token vào ô và bấm **Bật tự động**.

Từ đó mỗi lần thêm/sửa/xóa/trừ ngày, trang tự commit `phat.json`; người xem tải lại sẽ thấy danh sách mới. Token chỉ lưu trong `localStorage` của trình duyệt admin, không nằm trong mã nguồn. Muốn tắt: bấm **Tắt tự động** hoặc thu hồi token trên GitHub. Nếu chưa bật, vẫn dùng được cách cũ: **Xuất data.js** rồi thay file trên GitHub.
- **Quản trị**: đăng nhập mới sửa được ca và ghi chú.

## Cấu trúc

| File | Nội dung |
|---|---|
| `index.html` | Trang chính |
| `styles.css` | Giao diện (ưu tiên điện thoại) |
| `app.js` | Hiển thị, đăng nhập, trình sửa |
| `schedule-core.js` | Thuật toán xoay ca theo Quy luật |
| `data.js` | Danh sách người, ca, ngày gốc, chỉnh tay |
| `auth.js` | Tài khoản quản trị (lưu mã băm mật khẩu) |

## Quy luật xoay ca

- Người **cố định** giữ nguyên ca (Khoa bug – ca 5).
- Người **chỉ đêm** xoay trong ca 6–9: 6→9, 7→6, 8→7, 9→8.
- Còn lại **dịch lên 1 ca**: 1→9, 2→1, 3→2, 4→3, 6→4, 7→6, 8→7, 9→8.
- Khi người chỉ đêm và người thường cùng cần ca 9: người chỉ đêm giữ ca 9.
  Người thường không bị thả về ca ngày (tránh kẹt ca ngày). Họ xuống ca đêm
  muộn nhất đang do người thường giữ, rồi những người phía trên được đẩy lên
  một bậc. Ví dụ 15/12: Minh Mìn ca 8, Đông skeleton ca 7, Hưng ba ba ca 4.
- Lịch lặp lại chu kỳ **12 ngày**, nên xem được cả ngày trong quá khứ.

## Đăng nhập

Tài khoản mặc định (sửa trong `auth.js`):

```
admin / LichGac@2026
```

Đổi mật khẩu: mở trang, bấm F12 → Console, chạy:

```js
bamMatKhau("mật-khẩu-mới")
```

Dán kết quả vào `matKhauHash` của tài khoản trong `auth.js`.

> Lưu ý: đây là trang tĩnh, mật khẩu chỉ chặn giao diện chứ không phải bảo mật
> máy chủ. Người rành kỹ thuật có thể sửa dữ liệu trong trình duyệt của họ.
> Muốn bảo mật thật thì cần backend riêng.

## Cập nhật lịch

Cách 1 – sửa trực tiếp trên GitHub:

1. Mở `data.js`, sửa `nguoi`, `dieuChinh`, `ghiChu`.
2. Commit.

Cách 2 – dùng trang quản trị:

1. Đăng nhập → **Chỉnh sửa** → chọn ca bằng ô chọn.
2. Bấm **Xuất data.js** (file được tải về và copy sẵn).
3. Vào repo trên GitHub, mở `data.js`, dán nội dung mới, commit.

Thay đổi trong trình sửa chỉ lưu trên máy đang dùng cho tới khi bạn đưa
`data.js` mới lên GitHub.

## Chạy thử trên máy

Mở thẳng `index.html` bằng trình duyệt là được (không cần server).

## Đưa lên GitHub Pages

```bash
git init
git add .
git commit -m "Lich gac"
git branch -M main
git remote add origin https://github.com/<tài-khoản>/<repo>.git
git push -u origin main
```

Sau đó vào **Settings → Pages → Source: Deploy from a branch → main / (root)**.
Trang sẽ có địa chỉ `https://<tài-khoản>.github.io/<repo>/`.
