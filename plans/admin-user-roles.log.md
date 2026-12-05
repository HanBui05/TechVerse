# Nhật ký — Admin đổi vai trò người dùng

Spec: [`admin-user-roles.md`](admin-user-roles.md).

## Bắt đầu từ đây (cập nhật 2026-12-05)

- **Task tiếp:** Người dùng duyệt wireframe `plans/admin-user-roles.wireframe.md`, rồi Task 2 Giao diện · Giao diện: Có
- Task 1 đã nhận (2026-12-05).
- Nhánh `feature/admin-user-roles`, commit cục bộ, chưa push.

## Quyết định người dùng chưa có trong spec

- 2026-12-05 — Người dùng chốt spec sau tự rà, giữ cả 5 diễn giải (chỉ MODERATOR; không đổi vai trò tài khoản ADMIN; gỡ thì đăng xuất; cho đổi khi bị khóa; copy mô tả cấp quyền mới). Đã ghi ở mục “Quyết định của người dùng” của spec.

## Câu hỏi mở cho người dùng

- (không có)

## Nhật ký phiên

### 2026-12-05 — Task 1 Backend
- TDD: 5 ca mới trong `AdminUserIntegrationTest` (cấp idempotent + người bị khóa; gỡ thu hồi phiên + gỡ lại no-op; chỉ MODERATOR + `abc`; tài khoản ADMIN kể cả chính mình → 409; 403/404). Đỏ: 500 (chưa có route).
- `./gradlew test --tests '...AdminUserIntegrationTest'` → 34/34 đạt (gồm 5 ca mới). Không chạy `AdminAuthorApplicationIntegrationTest` (spec đã bỏ). Không test: ca đồng thời, người gọi vừa bị khóa, thiếu hàng `roles` (như spec).
- Code: `ErrorCode` +2 mã; `User.removeRole`; `AdminUserService(Impl).changeRole` (khóa hàng `List.of(actor, user)`, kiểm actor → target → ADMIN → cấp/gỡ, gỡ có đổi thì `deleteAllTokensByUserId`, trả `getUserDetails`); controller `PUT`/`DELETE /{userId}/roles/{role}`. Caller khác của interface/enum: không có.
- Tự review (`code-review` medium): 2 phát hiện, không sửa. (1) Thu hồi token Redis trước commit, rollback thì người dùng bị đăng xuất mà vẫn là MODERATOR — bỏ: đúng mẫu `updateUserStatuses`, thu hồi phải chạy khi còn giữ khóa hàng user (chặn refresh chen giữa), rollback chỉ khiến đăng nhập lại. (2) `updatedAt` không đổi khi chỉ đổi `user_roles` — bỏ: UI không hiển thị `updatedAt`.

### 2026-12-05 — Tự rà spec
- Đối chiếu backend/frontend thật; sửa thân spec: `findByName` trả Optional, bẫy `Set.of` khi admin tự đổi mình, mã `DATA_CONFLICT`, thêm ca `abc`/người bị khóa vào “Xong khi”, bỏ chạy `AdminAuthorApplicationIntegrationTest`, chốt trả `getUserDetails`, copy lỗi theo `byCode` của `adminErrors.ts`, bỏ copy thành công + “Đang lưu…”, đổi copy mô tả cấp quyền. Chi tiết ở mục “Tự rà soát (Claude)” của spec.

### 2026-12-05 — Bỏ Codex (D-031)
- Người dùng chốt: không dùng Codex nữa, Claude tự rà spec và tự review. Đã hủy job Codex phản biện (lỗi mạng, chưa ghi gì). Sửa `CLAUDE.md`, `AGENTS.md` (ghi chú ngừng dùng), `plans/_template.md`, `PLAN.md`, `DECISIONS.md` (D-031), skill `plan-review`; `codex-workflow` thay bằng `task-workflow`. Spec đổi mục phản biện sang “Tự rà soát (Claude)”.

### 2026-12-05 — Viết spec
- Đối chiếu code: `AdminUserController` chỉ có list/detail/bulk-status; `user_roles` unique `(user_id, role_id)`; refresh đọc lại vai trò từ DB (`AuthServiceImpl.rolesOf`); access token kiểm `isTokenActive` nên `deleteAllTokensByUserId` thu hồi ngay; khóa hàng theo UUID dùng chung với khóa tài khoản và duyệt tác giả.
