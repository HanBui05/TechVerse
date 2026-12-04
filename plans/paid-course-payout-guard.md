# Chặn khóa có phí khi tác giả chưa khai tài khoản nhận tiền (`paid-course-payout-guard`)

Trạng thái: xem [`PLAN.md`](PLAN.md). Brief do Claude viết, người dùng duyệt 2026-12-04 (làn nhẹ, không vòng Codex phản biện).

**Mục tiêu:** Tác giả chỉ đặt được giá > 0 cho khóa học khi đã khai tài khoản nhận tiền (`author_payout_accounts`). Chưa khai thì server từ chối, giao diện hiện popup dẫn sang chỗ khai tài khoản.
**Làn:** Nhẹ

## Đường dẫn thuộc module

- `server/.../service/impl/AuthorCourseServiceImpl.java` (tạo: dòng ~62, sửa: ~110–131, import: ~506), `CoursePriceService.java`, `exception/ErrorCode.java`, `repository/OrderRepository.java` (truy vấn `author_payout_accounts` sẵn có ~360)
- `server/src/test/.../course/AuthorCourseIntegrationTest.java` (thêm ca), `CoursePriceServiceTest.java` nếu đặt kiểm tra ở đó
- `app/src/pages/Author/Courses/CourseInfoPanel.tsx` (công tắc “Miễn phí” `toggleFree`, `setPrice`), `app/src/services/courseService.ts` (`payoutAccount.get` sẵn có), `app/src/data/courseI18n.ts` (copy), `app/src/pages/Author/Revenue/AuthorRevenuePage.tsx` (neo `#payout-account` cho form tài khoản)

## Ngoài phạm vi

- Khóa có phí đã tồn tại của tác giả chưa khai tài khoản (dữ liệu dev: “PostgreSQL cho lập trình viên backend” của `huy.ngo`): **giữ nguyên, vẫn bán**; chỉ chặn khi đổi giá (người dùng chốt 2026-12-04).
- Xóa tài khoản nhận tiền (không có API xóa), chặn bán/ẩn khóa, đổi luồng duyệt Moderator, migration.

## Ràng buộc

- Được đổi API: **Có** (thêm mã lỗi 409, không đổi request/response thành công). Được đổi DB: **Không**.
- Chặn ở server là lớp thật; popup chỉ là trải nghiệm. Không gọi thêm API trên đường thành công của server ngoài một truy vấn tồn tại.

## Task 1 — Server từ chối giá > 0 khi chưa có tài khoản nhận tiền

**Đổi giao diện:** Không

### Quy tắc nghiệp vụ và mã lỗi

| Ca | Kết quả |
|---|---|
| Tạo khóa (`POST`, cả import) với `priceAmount` > 0, tác giả chưa có dòng `author_payout_accounts` | 409 `COURSE_PAYOUT_ACCOUNT_REQUIRED` — “Add a payout bank account before setting a course price” |
| Sửa (`PATCH`, cả nhánh chỉ đổi giá `changePrice`) với `priceAmount` > 0 **và khác giá hiện tại**, chưa có tài khoản | 409 `COURSE_PAYOUT_ACCOUNT_REQUIRED` |
| `PATCH` không gửi `priceAmount`, hoặc gửi đúng giá hiện tại (khóa cũ có phí) | Cho qua như trước |
| Khóa cũ có phí đổi sang giá có phí khác, chưa có tài khoản | 409 `COURSE_PAYOUT_ACCOUNT_REQUIRED` (giá mới là dữ liệu mới) |
| Khóa cũ có phí đổi về 0 (miễn phí), chưa có tài khoản | Cho qua (không bán thì không cần tài khoản) |
| `priceAmount` = 0 | Cho qua, không kiểm tài khoản |
| `priceAmount` thiếu kiểu, `null`, số thực, chuỗi, âm, sai khoảng | 400 `COURSE_PRICE_INVALID` như cũ, kiểm **trước** tài khoản (không lộ việc có tài khoản hay không qua mã lỗi khi body đã sai) |
| Không phải tác giả đã duyệt / tác giả bị đình chỉ / không phải chủ khóa / khóa không tồn tại | Mã lỗi quyền và trạng thái sẵn có, kiểm **trước** tài khoản (thứ tự: xác thực → quyền → tồn tại/chủ khóa → trạng thái khóa → giá → tài khoản) |
| Import khóa (JSON) có giá > 0, chưa có tài khoản | 409 trước khi ghi bất kỳ dòng nào (không tạo khóa dở) |
| Đã có tài khoản | Như cũ |
| Tài khoản bị đổi (`PUT`) đồng thời với lúc tạo khóa | Không cần khóa thêm: không có API xóa tài khoản, nên đã tồn tại thì luôn tồn tại |

Dữ liệu cũ (người dùng chốt 2026-12-04): **chỉ xét dữ liệu mới**. Không migration, không quét lại, không ẩn/chặn bán khóa có phí đang có; `PATCH` các trường khác của khóa cũ vẫn chạy như trước.

### Kế hoạch thực thi

- TDD: thêm ca vào `AuthorCourseIntegrationTest` — tạo có phí không tài khoản → 409 và DB không có khóa mới; có tài khoản → 201; miễn phí không tài khoản → 201; khóa cũ có phí sửa tiêu đề → 200; khóa cũ gửi lại đúng giá → 200; đổi giá có phí → có phí không tài khoản → 409 và giá trong DB không đổi; có phí → 0 không tài khoản → 200; giá sai khoảng không tài khoản → 400 (không phải 409); import có phí không tài khoản → 409 và không có dòng nào được ghi. Chạy theo skill `backend-test`, chỉ lớp này.
- Kiểm tồn tại tài khoản bằng truy vấn sẵn có trong `OrderRepository` (hoặc thêm `existsPayoutAccount` cùng file); đặt kiểm ở một chỗ dùng chung cho 3 đường (tạo/sửa/import).

### Xong khi

- [ ] Các ca bảng trên có test tích hợp đạt; lớp `AuthorCourseIntegrationTest` xanh.

## Task 2 — Popup dẫn sang khai tài khoản

**Đổi giao diện:** Có — wireframe là khung dưới, người dùng duyệt 2026-12-04 (thay file `.wireframe.md`).

```
┌───────────────────────────────────────────┐
│ Cần tài khoản nhận tiền                   │
│ Để bán khóa học có phí, hãy khai tài      │
│ khoản ngân hàng nhận doanh thu trước.     │
│                                           │
│        [Để miễn phí]  [Khai tài khoản →]  │
└───────────────────────────────────────────┘
```

### Phạm vi

- `CourseInfoPanel`: khi tác giả tắt “Miễn phí” mà `payoutAccount.get()` trả `account: null` → mở popup (`AlertDialog` có sẵn). Đọc tài khoản một lần khi mở form; lỗi đọc thì không chặn (server vẫn chặn).
- **Để miễn phí:** giữ “Miễn phí” bật, giá 0, ở lại form. **Khai tài khoản:** sang `/author/revenue#payout-account` (form tài khoản cuộn tới, focus ô đầu); nếu form khóa học có thay đổi chưa lưu thì popup ghi thêm một dòng nhắc “Thay đổi chưa lưu sẽ mất — hãy lưu nháp trước.”
- Lưu/import nhận 409 `COURSE_PAYOUT_ACCOUNT_REQUIRED` → mở đúng popup đó thay cho thông báo lỗi chung.
- Mobile 390: hai nút xếp dọc, vùng chạm ≥ 44px.

### Copy vi/en

| Khóa | vi | en |
|---|---|---|
| Tiêu đề | Cần tài khoản nhận tiền | Payout account required |
| Nội dung | Để bán khóa học có phí, hãy khai tài khoản ngân hàng nhận doanh thu trước. | To sell a paid course, add the bank account that receives your earnings first. |
| Nhắc chưa lưu | Thay đổi chưa lưu sẽ mất — hãy lưu nháp trước. | Unsaved changes will be lost — save a draft first. |
| Nút 1 | Để miễn phí | Keep it free |
| Nút 2 | Khai tài khoản | Add account |

### Xong khi

- [ ] Test trong file test sẵn có của form khóa học (tác giả): tắt “Miễn phí” không tài khoản → popup; “Để miễn phí” giữ giá 0; có tài khoản → không popup; 409 từ server → popup.
- [ ] Test trang doanh thu: `#payout-account` focus form tài khoản.
- [ ] `npm run build` đạt; kiểm bằng mắt popup desktop + 390px (skill `visual-check`), nhớ build lại container `web` nếu xem ở cổng 3000.
