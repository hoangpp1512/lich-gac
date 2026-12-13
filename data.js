/* Dữ liệu lịch gác — sửa trực tiếp file này trên GitHub cũng được.
   ngayGoc: ngày ứng với bảng gốc trong file Excel.
   nguoi[].nhom: "thuong" (xoay cả ngày/đêm) | "dem" (chỉ xoay ca đêm) | "codinh"
   dieuChinh: chỉnh tay theo từng ngày, dạng { "2026-12-14": { "1": "hung" } }
   ghiChu: ghi chú theo ngày, dạng { "2026-12-14": "Họp giao ban" } */
window.LICH_GAC_DATA = {
  tieuDe: "LLVT phường Đồng Văn",
  phuDe: "Lịch gác & phạt",
  ngayGoc: "2026-12-12",

  ca: [
    { so: 1, gio: "6h–11h", loai: "Ngày" },
    { so: 2, gio: "11h–13h15", loai: "Ngày" },
    { so: 3, gio: "13h15–18h", loai: "Ngày" },
    { so: 4, gio: "18h–22h", loai: "Ngày" },
    { so: 5, gio: "22h–23h30", loai: "Đêm" },
    { so: 6, gio: "23h30–1h", loai: "Đêm" },
    { so: 7, gio: "1h–2h30", loai: "Đêm" },
    { so: 8, gio: "2h30–4h", loai: "Đêm" },
    { so: 9, gio: "4h–6h", loai: "Đêm" }
  ],

  nguoi: [
    { id: "hung", ten: "Hưng ba ba", ca: 1, nhom: "thuong" },
    { id: "dong", ten: "Đông skeleton", ca: 2, nhom: "thuong" },
    { id: "minh", ten: "Minh Mìn", ca: 3, nhom: "thuong" },
    { id: "thang", ten: "Thắng - Sói hoang dã", ca: 4, nhom: "thuong" },
    { id: "khoa", ten: "Khoa pug", ca: 5, nhom: "codinh" },
    { id: "manh", ten: "Mạnh đơ", ca: 6, nhom: "thuong" },
    { id: "phuong", ten: "Phương phấn", ca: 7, nhom: "thuong" },
    { id: "hoang", ten: "Ma Hoàng", ca: 8, nhom: "dem" },
    { id: "cao", ten: "Ma Cao", ca: 9, nhom: "dem" }
  ],

  ghiChu: {},
  dieuChinh: {},

  /* Án phạt. Admin sửa trên web rồi xuất data.js.
     giaNgay / giaTuan: số tiền để giảm án.
     danhSach[].tuan + ngay: thời gian phạt. Ngày kết thúc tự tính. */
  phat: {
    giaNgay: 15000,
    giaTuan: 70000,
    chuTaiKhoan: "NGUYEN HUY HOANG",
    nganHang: "MoMo",
    qr: "qr-momo.png",
    danhSach: []
  }
};
