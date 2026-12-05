# Nhật ký — Admin đổi vai trò người dùng

Spec: [`admin-user-roles.md`](admin-user-roles.md).

## Bắt đầu từ đây (cập nhật 2026-12-05)

- **Task tiếp:** Không còn task — chờ CI và người dùng merge PR #20 (https://github.com/HanBui05/TechVerse/pull/20, mở 2026-12-05, giữ 5 commit) · Giao diện: Không
- Task 1, Task 2 đã nhận (2026-12-05).
- Chưa kiểm (Task 2): bấm xác nhận cấp/gỡ trên app thật; ẩn nút với ADMIN chỉ có unit test.
- Nhánh `feature/admin-user-roles`, commit cục bộ, chưa push.

## Quyết định người dùng chưa có trong spec

- (không có — đã đưa vào spec 2026-12-05)

## Câu hỏi mở cho người dùng

- (không có)

## Nhật ký phiên

### 2026-12-05 — Nhận Task 2, đồng bộ spec
- Người dùng nhận Task 2; commit `65df349`. Đồng bộ spec: 14 mục “Xong khi” đánh `[x]` (mục ẩn nút với ADMIN ghi chưa kiểm bằng mắt), thêm dòng “Đã nhận” cho từng task, đưa copy lỗi chung và kiểu nút gỡ (`outline` + `text-danger`) vào thân spec.

### 2026-12-05 — Task 2 Giao diện
- Wireframe duyệt 2026-12-05, nút gỡ `outline` chữ đỏ. TDD: 4 ca mới trong `AdminUsersPage.test.tsx` (cấp, gỡ, ẩn với ADMIN, 409 vi/en); đỏ: không thấy nút.
- `npx vitest run src/pages/Admin/AdminUsersPage.test.tsx` → 14/14 đạt; `npm run build` đạt (chạy lại sau lần sửa `sm:ml-auto`).
- Kiểm mắt (Playwright MCP, Vite :3000 + backend của người dùng, `/admin/users`, hộp chi tiết Trần Thu Hà đang là MODERATOR): desktop 1280 dark + light — nút gỡ chữ đỏ có viền, Khóa đỏ đặc, dạt phải (sửa `sm:ml-auto` sau khi thấy dạt trái); mobile cảm ứng 390 dark + light — coarse, không cuộn ngang, 2 nút 309×44 xếp dọc, không tràn chữ; hộp xác nhận gỡ đúng copy, nút 44px. Không bấm xác nhận (không đổi dữ liệu dev).
- Tự review (soát diff thủ công): 1 lỗi đã sửa — đóng/đổi người trong lúc chờ API thì kết quả mở lại hộp người cũ; giờ chỉ cập nhật khi `selected.id` khớp. Sau sửa: 14/14 đạt, build đạt.
- Lệch khác spec: lỗi chung khi đổi vai trò dùng fallback inline “Không thể đổi vai trò / Could not change the role” (spec không ghi).

### 2026-12-05 — Nhận Task 1, viết wireframe
- Người dùng nhận Task 1; commit cục bộ `fb10d1d` (kèm 2 commit tài liệu riêng: deploy-readiness, bỏ Codex).
- Viết `plans/admin-user-roles.wireframe.md`: nút vai trò `outline` (icon `ShieldPlus`/`ShieldMinus`) trước nút Khóa ở footer hộp chi tiết; mobile xếp dọc full width; 2 `AlertDialog`; trạng thái đang gửi/thành công/lỗi. Câu hỏi mở: nút gỡ `outline` chữ đỏ hay `destructive`.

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
