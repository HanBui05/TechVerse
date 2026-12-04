# Nhật ký paid course payout guard

Trạng thái chính thức: xem [`PLAN.md`](PLAN.md). Brief: [`paid-course-payout-guard.md`](paid-course-payout-guard.md).

## Bắt đầu từ đây (cập nhật 2026-12-04)

- **Task tiếp:** Task 2 — popup dẫn sang khai tài khoản (wireframe = khung trong brief, đã duyệt) · Giao diện: Có
- Task 1 đã nhận (2026-12-04).
- Nhánh `feature/paid-course-payout-guard` tạo từ `feature/ui-redesign` (16d7fb9) vì form tác giả đã được redesign ở đó.

## Quyết định người dùng chưa có trong spec

- 2026-12-04 — Chỉ xét dữ liệu mới, dữ liệu cũ để yên; xử lý ngoại lệ càng chặt càng tốt (đã đưa vào bảng Task 1).
- 2026-12-04 — Bỏ Codex review cho Task 1 (người dùng yêu cầu khi review đang chạy).
- 2026-12-04 — Duyệt brief làn nhẹ + khung popup làm wireframe; khóa có phí cũ của tác giả chưa khai tài khoản giữ nguyên, chỉ chặn khi đổi giá.

## Lệch khác spec

- Task 1: `POST /author/courses/import` chỉ đọc file trả nội dung, không ghi DB và không mang giá → ca “import có phí” đã được chặn qua `POST` tạo khóa; không thêm test riêng cho import.
- Task 1: kiểm tài khoản đặt ở `AuthorCourseServiceImpl.requirePayoutAccount` (dùng `OrderRepository.findPayoutAccount` sẵn có), không ở `CoursePriceService` để giữ unit test không Spring.
- Task 1: test dùng chung `CourseIntegrationTestBase.setPrice` thêm tài khoản tạm rồi xóa — mô phỏng khóa có phí cũ, giữ nguyên ý các test payout/admin dựa trên “chưa có tài khoản”.

## Nhật ký phiên

### 2026-12-04 — Task 1 server 409
- Task 1 đã nhận (2026-12-04), bỏ Codex review theo yêu cầu.
- Thêm `COURSE_PAYOUT_ACCOUNT_REQUIRED` (409); chặn ở tạo, `changePrice`, `applyEdits` (SAVE/SUBMIT), sau kiểm quyền/trạng thái/giá; giá mới > 0 khác giá hiện tại mới cần tài khoản.
- TDD: `AuthorCourseIntegrationTest.newPaidPriceNeedsAPayoutAccountButOldPricesStay` đỏ (201≠409) → xanh.
- Cuối: `./gradlew test` 11 lớp (AuthorCourse, AuthorPayout, CourseLearning, CoursePriceService, CourseStudents, LessonTutor, ModeratorCourse, Order, PaymentConfirmation, Payos, PublishedCourse) — 118/118 đạt.
- Chưa kiểm: full backend (CI).
