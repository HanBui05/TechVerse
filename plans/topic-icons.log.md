# Nhật ký — Icon chủ đề bằng Iconify

Spec: [`topic-icons.md`](topic-icons.md).

## Bắt đầu từ đây (cập nhật 2026-12-05)

- **Task tiếp:** Task 2 — Giao diện (wireframe trước, chờ duyệt) · Giao diện: Có
- Task 1 đã nhận (2026-12-06).
- Nhánh `feature/topic-icons` (từ `main`). Nhánh này chưa có `task-workflow`/CLAUDE.md D-031 (nằm ở `feature/admin-user-roles`, PR #20) — rebase sau khi PR #20 merge.
- Sau Task 1: Admin/trang chủ/phỏng vấn tạm hiện chữ cái đầu tới khi Task 2 xong (đúng Ràng buộc). Không deploy riêng.

## Quyết định người dùng chưa có trong spec

- (không có)

## Câu hỏi mở cho người dùng

- (không có — xem "Diễn giải chờ chốt" trong spec)

## Nhật ký phiên

### 2026-12-05 — Task 1 Backend (đã nhận 2026-12-06)
- V24 (nới `varchar(100)`, tiền tố `simple-icons:`, CHECK `topics_icon_check`); `@Size(100)` + `@Pattern` cùng message ở 2 DTO; `Topic.icon` length 100; `ArticleTaxonomyResponse.icon` (tag luôn null) qua repository + course service.
- TDD: `TopicIconMigrationTest` đỏ đúng lý do (`docker` chưa đổi) rồi xanh.
- `./gradlew test --tests TopicIconMigrationTest --tests AdminTopicIntegrationTest --tests InterviewPracticeIntegrationTest --tests PublishedArticleIntegrationTest --tests SavedArticleIntegrationTest --tests PublishedCourseIntegrationTest`: 59/59 đạt (1+18+11+16+8+5).
- Lệch khác spec: `TopicIconMigrationTest` đặt ở gói `admin`; thêm `@Size(max=100)` (regex không giới hạn độ dài) cùng message để field `icon` luôn một thông điệp. Chưa kiểm: full backend (CI).
- Tự review (code-review medium): 0 bug, 2 nit — PLAN.md lệch trạng thái (đã sửa); frontend tạm hỏng tới Task 2 (đúng Ràng buộc, không sửa).

### 2026-12-05 — Viết spec
- Người dùng chọn hướng Iconify sau khi thấy icon chủ đề sai (thẻ công khai băm tên ra icon lucide ngẫu nhiên; `simple-icons` một màu, thiếu Java/AWS/C#/OpenAI).
- Spec viết + tự rà một lượt; đo: chunk `simple-icons` 5,29 MB (gzip 2,17 MB); Iconify `logos` 2.093, `devicon` 1.202, `lucide` 2.177, `simple-icons` 3.476 icon.
