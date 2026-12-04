# Nhật ký paid course payout guard

Trạng thái chính thức: xem [`PLAN.md`](PLAN.md). Brief: [`paid-course-payout-guard.md`](paid-course-payout-guard.md).

## Bắt đầu từ đây (cập nhật 2026-12-04)

- **Task tiếp:** Cuối module — đồng bộ spec theo log: chờ người dùng chọn người làm (không dùng Codex) · Giao diện: Không
- Task 1, Task 2 đã nhận (2026-12-04).
- PR #19 `feature/paid-course-payout-guard` → `main` (2026-12-05), 13 commit gồm cả `ui-redesign` + `interview-browse`; chờ CI và người dùng merge (Create a merge commit).
- 2026-12-05: người dùng yêu cầu commit hết + mở PR; đợt làm lại giao diện các trang soạn thảo (không do Claude viết) đã commit riêng sau khi chạy 13 file test liên quan (144 đạt; `InterviewPages` timeout khi chạy song song build, chạy riêng 11/11) + `npm run build` đạt.
- Nhánh `feature/paid-course-payout-guard` tạo từ `feature/ui-redesign` (16d7fb9) vì form tác giả đã được redesign ở đó.

## Quyết định người dùng chưa có trong spec

- 2026-12-04 — Chỉ xét dữ liệu mới, dữ liệu cũ để yên; xử lý ngoại lệ càng chặt càng tốt (đã đưa vào bảng Task 1).
- 2026-12-04 — Bỏ Codex review cho Task 1 và Task 2; dừng cả bước Codex đồng bộ spec, không chạy Codex nữa trong module này (người dùng yêu cầu).
- 2026-12-04 — Duyệt brief làn nhẹ + khung popup làm wireframe; khóa có phí cũ của tác giả chưa khai tài khoản giữ nguyên, chỉ chặn khi đổi giá.

## Lệch khác spec

- Task 1: `POST /author/courses/import` chỉ đọc file trả nội dung, không ghi DB và không mang giá → ca “import có phí” đã được chặn qua `POST` tạo khóa; không thêm test riêng cho import.
- Task 1: kiểm tài khoản đặt ở `AuthorCourseServiceImpl.requirePayoutAccount` (dùng `OrderRepository.findPayoutAccount` sẵn có), không ở `CoursePriceService` để giữ unit test không Spring.
- Task 2: import khóa (`MarkdownComposer` → `/import`) chỉ đọc file, không lưu giá nên không bao giờ nhận 409; chỉ nối 409 ở lưu/tạo.
- Task 2: “Khai tài khoản” bỏ qua vòng tự lưu khi rời trang (`guard.current = null`) — đúng copy “Thay đổi chưa lưu sẽ mất”; nếu không, lưu lại giá có phí sẽ 409 lần nữa.
- Task 2: `#payout-account` mở hộp thoại form tài khoản sẵn có (form nằm trong `Dialog`, không có khối để cuộn tới) và focus ô “Ngân hàng”.
- Task 1: test dùng chung `CourseIntegrationTestBase.setPrice` thêm tài khoản tạm rồi xóa — mô phỏng khóa có phí cũ, giữ nguyên ý các test payout/admin dựa trên “chưa có tài khoản”.

## Nhật ký phiên

### 2026-12-04 — Hỏi đáp thanh toán (không sửa code)
- Đã đối chiếu code: chống bấm 2 lần, mạng lag, webhook trùng/trễ, trả sau hạn, trả thiếu/trả 2 lần, đổi giá đồng thời đều có xử lý. Lỗ hổng: không có job định kỳ đối soát payOS — mất webhook + người mua không quay lại thì đơn đã trả vẫn treo tới khi Admin bấm sync. Đã đề xuất module nhỏ có spec; chờ người dùng quyết.

### 2026-12-04 — Task 2 popup tài khoản nhận tiền
- Task 2 đã nhận (2026-12-04), không Codex review.
- `CourseInfoPanel`: đọc `payoutAccount.get()` khi mở form (lỗi → không chặn); tắt “Miễn phí” khi chưa có tài khoản → `AlertDialog`; shell đếm 409 `COURSE_PAYOUT_ACCOUNT_REQUIRED` → mở cùng popup thay lỗi chung. `AuthorRevenuePage`: neo `#payout-account` mở form + focus.
- TDD: 4 ca mới đỏ → xanh. Cuối: `npx vitest run CourseEditorPage.test.tsx AuthorRevenue.test.tsx` 38/38; `npm run build` đạt.
- Kiểm mắt (Playwright MCP, dark, `huy.ngo` chưa có tài khoản, `/author/courses/new`, build lại container `web`): desktop khớp khung; “Khai tài khoản” → `/author/revenue#payout-account`, focus `payout-bank`; 390px cảm ứng: nút xếp dọc 309×44, không cuộn ngang.
- Chưa kiểm: light theme; popup do 409 thật trên màn (container `server` chạy code trước Task 1) — đã có test.

### 2026-12-04 — Task 1 server 409
- Task 1 đã nhận (2026-12-04), bỏ Codex review theo yêu cầu.
- Thêm `COURSE_PAYOUT_ACCOUNT_REQUIRED` (409); chặn ở tạo, `changePrice`, `applyEdits` (SAVE/SUBMIT), sau kiểm quyền/trạng thái/giá; giá mới > 0 khác giá hiện tại mới cần tài khoản.
- TDD: `AuthorCourseIntegrationTest.newPaidPriceNeedsAPayoutAccountButOldPricesStay` đỏ (201≠409) → xanh.
- Cuối: `./gradlew test` 11 lớp (AuthorCourse, AuthorPayout, CourseLearning, CoursePriceService, CourseStudents, LessonTutor, ModeratorCourse, Order, PaymentConfirmation, Payos, PublishedCourse) — 118/118 đạt.
- Chưa kiểm: full backend (CI).
