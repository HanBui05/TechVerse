# Nhật ký paid course payout guard

Trạng thái chính thức: xem [`PLAN.md`](PLAN.md). Brief: [`paid-course-payout-guard.md`](paid-course-payout-guard.md).

## Bắt đầu từ đây (cập nhật 2026-12-04)

- **Task tiếp:** Task 1 — server 409 `COURSE_PAYOUT_ACCOUNT_REQUIRED` (TDD, `AuthorCourseIntegrationTest`) · Giao diện: Không
- Sau Task 1: Task 2 popup (wireframe = khung trong brief, đã duyệt) · Giao diện: Có
- Nhánh `feature/paid-course-payout-guard` tạo từ `feature/ui-redesign` (16d7fb9) vì form tác giả đã được redesign ở đó; chưa commit gì.

## Quyết định người dùng chưa có trong spec

- 2026-12-04 — Chỉ xét dữ liệu mới, dữ liệu cũ để yên; xử lý ngoại lệ càng chặt càng tốt (đã đưa vào bảng Task 1).
- 2026-12-04 — Duyệt brief làn nhẹ + khung popup làm wireframe; khóa có phí cũ của tác giả chưa khai tài khoản giữ nguyên, chỉ chặn khi đổi giá.

## Lệch khác spec

- (chưa có)

## Nhật ký phiên
