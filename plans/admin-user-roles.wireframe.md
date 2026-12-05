# Wireframe — Admin đổi vai trò người dùng (Task 2)

Spec: [`admin-user-roles.md`](admin-user-roles.md) — Task 2. Chờ người dùng duyệt trước khi code giao diện.
Phạm vi: chỉ phần chân (footer) của hộp chi tiết người dùng (`Dialog` trong `AdminUsersPage`) và một `AlertDialog` xác nhận mới. Danh sách, bộ lọc, thân hộp chi tiết giữ nguyên.
Ký hiệu: `[🛡+ …]` = icon lucide `ShieldPlus`, `[🛡− …]` = `ShieldMinus`, `[🔒 …]` = `Lock` (nút sẵn có), `{badge}` = huy hiệu vai trò sẵn có (`roleBadges`).

## 1. Hộp chi tiết — người dùng chưa có MODERATOR

### Desktop (hộp rộng `sm:max-w-lg` ≈ 512px)

```
┌────────────────────────────────────────────────────┐
│ (avatar)  Plain Learner                         ✕  │  ← header sẵn có
│           learner@example.com                      │
│           {Người học} {Đang hoạt động}             │
├────────────────────────────────────────────────────┤
│ …thông tin tài khoản sẵn có (không đổi)…           │
│                                                    │
├────────────────────────────────────────────────────┤
│ Ngày tạo: 02/11/2026                               │  ← footer: ngày tạo bên trái,
│            [🛡+ Cấp quyền kiểm duyệt] [🔒 Khóa tài khoản] │    nhóm nút bên phải (gap 8)
└────────────────────────────────────────────────────┘
   Nút vai trò: variant `outline`, cùng cỡ và class `touch` với nút Khóa.
   Nút Khóa giữ nguyên (`destructive` khi đang hoạt động, `default` khi bị khóa) và luôn đứng cuối.
   Footer đã là `flex-wrap justify-between`: thiếu chỗ thì nhóm nút xuống dòng dưới ngày tạo.
```

### Mobile (390px — hộp gần full màn hình)

```
┌──────────────────────────────┐
│ (avatar) Plain Learner     ✕ │
│          learner@example.com │
│          {Người học} {Hoạt động}│
├──────────────────────────────┤
│ …thông tin sẵn có…           │
├──────────────────────────────┤
│ Ngày tạo: 02/11/2026         │
│ ┌──────────────────────────┐ │
│ │ 🛡+ Cấp quyền kiểm duyệt │ │  ← dưới 640px: hai nút xếp dọc, rộng 100%,
│ └──────────────────────────┘ │    cao ≥ 44px (class `touch`)
│ ┌──────────────────────────┐ │
│ │ 🔒 Khóa tài khoản        │ │
│ └──────────────────────────┘ │
└──────────────────────────────┘
```

## 2. Hộp chi tiết — người dùng đã có MODERATOR

```
Desktop footer:
│ Ngày tạo: 02/11/2026                                │
│            [🛡− Gỡ quyền kiểm duyệt] [🔒 Khóa tài khoản] │
   Nút gỡ: `outline` + chữ/icon màu `text-danger` (không dùng nền đỏ để không lấn nút Khóa).
   Header hiện thêm {Kiểm duyệt viên} trong nhóm huy hiệu.

Mobile: như mục 1, nút trên đổi thành "🛡− Gỡ quyền kiểm duyệt" chữ đỏ.
```

## 3. Hộp chi tiết — người dùng có ADMIN

```
│ Ngày tạo: 02/11/2026                [🔒 Khóa tài khoản] │  ← không có nút vai trò (giống hôm nay)
```

## 4. Hộp xác nhận (`AlertDialog`, dùng lại component sẵn có)

### Cấp quyền

```
┌──────────────────────────────────────────────┐
│ Cấp quyền kiểm duyệt?                        │
│ Plain Learner sẽ có quyền kiểm duyệt nội dung │
│ và xử lý báo cáo sau khi tải lại trang hoặc  │
│ đăng nhập lại.                               │
│                                              │
│                        [ Hủy ]  [ Cấp quyền ]│  ← nút xác nhận variant `default`
└──────────────────────────────────────────────┘
```

### Gỡ quyền

```
┌──────────────────────────────────────────────┐
│ Gỡ quyền kiểm duyệt?                         │
│ Plain Learner sẽ mất quyền kiểm duyệt và bị  │
│ đăng xuất khỏi mọi thiết bị.                 │
│                                              │
│                        [ Hủy ]  [ Gỡ quyền ] │  ← nút xác nhận variant `destructive`
└──────────────────────────────────────────────┘
```

Mobile: `AlertDialog` sẵn có tự xếp hai nút dọc, nút xác nhận ở trên — không đổi.
Copy tiếng Anh theo bảng “Copy vi/en” của spec.

## 5. Trạng thái

| Trạng thái | Hiển thị |
|---|---|
| Thường | Như mục 1–3. |
| Đang gửi (sau khi bấm xác nhận) | `AlertDialog` đóng; nút vai trò và nút Khóa cùng bị vô hiệu (`loading` dùng chung) cho tới khi có kết quả. Không thêm chữ “Đang lưu…”. |
| Thành công | Huy hiệu {Kiểm duyệt viên} hiện/mất ngay trong header; nút đổi giữa “Cấp”/“Gỡ”; danh sách phía sau tải lại. Không có thông báo riêng. |
| Lỗi | Khối lỗi đỏ sẵn có (`errorText`) hiện ở đầu thân hộp chi tiết, ví dụ: “Không thể đổi vai trò của tài khoản quản trị.” (409), hoặc copy 403/404/5xx sẵn có. Nút bật lại; vai trò giữ nguyên. |
| Rỗng | Không áp dụng (hộp chi tiết luôn có một người dùng). |

## Duyệt

- Người dùng duyệt 2026-12-05; nút gỡ dùng `outline` chữ đỏ.
