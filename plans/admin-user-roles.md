# Admin đổi vai trò người dùng

Trạng thái: xem [`PLAN.md`](PLAN.md). Spec do Claude viết và tự rà một lượt (D-031, 2026-12-05; skill `plan-review`).

**Mục tiêu:** Admin cấp hoặc gỡ vai trò **MODERATOR** cho một người dùng ngay trong hộp chi tiết của trang Admin → Người dùng, thay cho việc chạy SQL tay trên database production. Vai trò ADMIN không cấp và không gỡ được qua ứng dụng.
**Làn:** Đầy đủ

## Đường dẫn thuộc module

- `server/src/main/java/com/techverse/server/controller/AdminUserController.java`
- `server/src/main/java/com/techverse/server/service/AdminUserService.java`, `server/src/main/java/com/techverse/server/service/impl/AdminUserServiceImpl.java`
- `server/src/main/java/com/techverse/server/entity/User.java` (thêm hàm gỡ vai trò)
- `server/src/main/java/com/techverse/server/exception/ErrorCode.java` (2 mã mới)
- `server/src/test/java/com/techverse/server/admin/AdminUserIntegrationTest.java`
- `app/src/pages/Admin/AdminUsersPage.tsx`, `app/src/pages/Admin/AdminUsersPage.test.tsx`, `app/src/pages/Admin/adminErrors.ts`
- `plans/admin-user-roles.wireframe.md` (cổng wireframe trước Task 2)

## Ngoài phạm vi

- Cấp/gỡ **ADMIN** (người dùng chốt 2026-12-05: không gán, không xóa ADMIN qua ứng dụng; tạo admin vẫn bằng SQL theo RUNBOOK).
- Cấp/gỡ **AUTHOR**: giữ luồng duyệt đơn tác giả hiện có (`AdminAuthorApplicationServiceImpl`). **LEARNER**: mọi tài khoản đều có, không đổi.
- Lịch sử/audit thay đổi vai trò, thông báo cho người bị đổi, đổi vai trò hàng loạt.
- Không đổi trang danh sách (bộ lọc, bảng), chỉ thêm hành động trong hộp chi tiết.

## Ràng buộc

- Được đổi API: **Có** (2 endpoint mới, không đổi endpoint cũ). Được đổi DB (Flyway mới): **Không** — dùng bảng `user_roles` có sẵn (ràng buộc `uq_user_roles_user_role (user_id, role_id)`, V1).
- Giữ nguyên hành vi hiện tại: **Có** (danh sách, chi tiết, khóa/mở khóa, duyệt tác giả không đổi).
- Code mới đặt vào class sẵn có (luật “ít class”, `.claude/rules/backend.md`); không tạo DTO mới nếu dùng lại được `AdminUserDetailResponse`.

## Task 1 — Backend: API cấp/gỡ MODERATOR

**Giai đoạn:** Backend
**Đổi giao diện:** Không
**Đã nhận:** 2026-12-05 — log [Task 1 Backend](admin-user-roles.log.md), commit `fb10d1d`.

### Phạm vi

- `PUT /api/v1/admin/users/{userId}/roles/{role}` — cấp vai trò. Idempotent: người dùng đã có vai trò thì trả 200, không đổi gì.
- `DELETE /api/v1/admin/users/{userId}/roles/{role}` — gỡ vai trò. Idempotent: không có vai trò thì trả 200, không đổi gì.
- Cả hai yêu cầu `ROLE_ADMIN` (`@PreAuthorize("hasRole('ADMIN')")` như các endpoint cùng controller), trả `ApiResponse<AdminUserDetailResponse>` của người bị đổi (giống `GET /{userId}`) để frontend cập nhật huy hiệu vai trò ngay.
- `{role}` chỉ nhận `MODERATOR`.
- Gỡ MODERATOR **có thay đổi thật** thì thu hồi mọi phiên của người đó (`tokenService.deleteAllTokensByUserId`, giống khóa tài khoản): access token bị kiểm `isTokenActive` ở `JwtConfiguration` nên mất quyền ngay, phải đăng nhập lại. Cấp MODERATOR không thu hồi phiên: vai trò mới có hiệu lực ở lần làm mới token kế tiếp (access token 15 phút, `rolesOf` đọc lại DB khi refresh) hoặc khi đăng nhập lại.

### Quy tắc nghiệp vụ và mã lỗi

| Trường / tình huống | Ràng buộc | HTTP / mã lỗi | Copy hiển thị |
|---|---|---|---|
| Người gọi không có ROLE_ADMIN | `@PreAuthorize` | 403 (handler sẵn có) | — |
| `{role}` không phải tên enum (`abc`, cả `moderator` viết thường) | Spring không chuyển được sang `RoleName` | 400 `VALIDATION_ERROR` (handler `MethodArgumentTypeMismatchException` sẵn có) | — |
| `{role}` là `ADMIN`, `AUTHOR` hoặc `LEARNER` | Chỉ MODERATOR được đổi qua API này | 400 `ROLE_NOT_ASSIGNABLE` (mã mới) | Task 2 |
| `userId` không tồn tại | — | 404 `USER_NOT_FOUND` (sẵn có) | Task 2 |
| Người bị đổi đang có vai trò ADMIN (gồm chính người gọi) | Không đổi vai trò của tài khoản quản trị qua ứng dụng | 409 `ADMIN_ROLES_IMMUTABLE` (mã mới) | Task 2 |
| Người gọi không còn là admin đang hoạt động lúc ghi (vừa bị admin khác khóa) | Kiểm lại sau khi khóa hàng | 403 `ACCESS_DENIED` (mã hiện dùng ở `AdminAuthorApplicationServiceImpl` cho cùng ca; dùng đúng mã đó) | Copy 403 sẵn có |
| Bảng `roles` thiếu hàng MODERATOR (cấu hình hỏng) | `roleRepository.findByName` trả rỗng | 500 `INTERNAL_ERROR` (như `updateUserStatuses` dòng 126) | Copy 5xx sẵn có |
| Hai admin cùng đổi một người cùng lúc | Khóa hàng `users` của người gọi + người bị đổi theo thứ tự UUID (`findAllByIdForAdminStatusUpdate`, như khóa tài khoản/duyệt tác giả); thao tác idempotent; unique `(user_id, role_id)` chặn trùng | Request sau chờ request trước rồi trả trạng thái cuối, 200 | — |
| Người bị đổi đang bị khóa (`is_active = false`) | Vẫn cho đổi (vai trò là dữ liệu; tài khoản khóa không đăng nhập được) | 200 | — |
| Cấp khi đã có / gỡ khi không có | No-op, không thu hồi phiên | 200 | — |

### Kế hoạch thực thi

- **File cần đụng:**
  - `ErrorCode` — thêm `ROLE_NOT_ASSIGNABLE(BAD_REQUEST)`, `ADMIN_ROLES_IMMUTABLE(CONFLICT)` cạnh nhóm `ADMIN_SELF_LOCK_NOT_ALLOWED` (dòng ~108–110).
  - `AdminUserController` — 2 handler `@PutMapping`/`@DeleteMapping("/{userId}/roles/{role}")`, `@PathVariable RoleName role`, lấy actor từ `@AuthenticationPrincipal Jwt` như `updateUserStatuses`.
  - `AdminUserService` + `AdminUserServiceImpl` — một hàm `changeRole(UUID actorId, UUID userId, RoleName role, boolean grant)` `@Transactional`: kiểm `role == MODERATOR` → khóa hai hàng user → kiểm actor active + ADMIN → kiểm target tồn tại → kiểm target không có ADMIN → cấp (`user.addRole(roleRepository.findByName(MODERATOR).orElseThrow(INTERNAL_ERROR))`, chỉ khi chưa có) hoặc gỡ → nếu gỡ có thay đổi thì `tokenService.deleteAllTokensByUserId(userId)` (hàm này yêu cầu caller giữ khóa hàng user — đã có) → trả `getUserDetails(userId)` (gọi trong cùng class nên chạy trong transaction ghi hiện tại và thấy vai trò vừa đổi; không dựng DTO riêng).
  - `User` — thêm `removeRole(RoleName)` trả `boolean` (xóa khỏi `userRoles`; `orphanRemoval = true` đã có trên mapping nên Hibernate xóa hàng).
- **Phần dùng lại:** `UserRepository.findAllByIdForAdminStatusUpdate` (khóa bi quan, `order by user.id`), `RoleRepository.findByName`, `hasRole` trong `AdminAuthorApplicationServiceImpl` (chép thành `private` trong service nếu chưa có), `tokenService.deleteAllTokensByUserId`.
- **Bẫy đã biết:**
  - `User.addRole` luôn `new UserRole` — phải kiểm đã có MODERATOR trước khi gọi, nếu không vi phạm unique và nhận 409 `DATA_CONFLICT` từ handler `DataIntegrityViolationException`.
  - Admin tự đổi mình: `actorId == userId`. Truyền `List.of(actorId, userId)` như `AdminAuthorApplicationServiceImpl:73` (cho phép trùng), **không** dùng `Set.of` (ném lỗi khi trùng phần tử); truy vấn trả một hàng, target là chính actor → 409 `ADMIN_ROLES_IMMUTABLE`.
  - Kiểm `role` trước khi khóa hàng để request sai không giữ khóa.
  - Gỡ rồi cấp lại trong cùng transaction không xảy ra (mỗi request một thao tác), không cần `flush` giữa chừng.
  - `rolesOf` ở `AuthServiceImpl` lọc AUTHOR theo hồ sơ duyệt; MODERATOR không bị lọc, không cần sửa.

### Xong khi

- [x] `PUT` cấp MODERATOR cho learner → 200, `data.roles` chứa `MODERATOR`; gọi lại lần hai → 200, DB vẫn đúng một hàng `user_roles` cho cặp đó.
- [x] `DELETE` gỡ MODERATOR → 200, `data.roles` không còn `MODERATOR`, mọi token của người đó bị thu hồi (request dùng access token cũ bị 401); gỡ lần hai → 200, không lỗi.
- [x] Cấp rồi gỡ MODERATOR cho một tài khoản đang bị khóa → 200 (gộp vào ca cấp hoặc ca gỡ).
- [x] `PUT .../roles/ADMIN` và `DELETE .../roles/ADMIN` → 400 `ROLE_NOT_ASSIGNABLE`; `PUT .../roles/abc` → 400 `VALIDATION_ERROR`; DB không đổi.
- [x] Đổi vai trò của một tài khoản đang có ADMIN (kể cả chính mình) → 409 `ADMIN_ROLES_IMMUTABLE`.
- [x] Người gọi không phải admin → 403; `userId` lạ → 404 `USER_NOT_FOUND`.
- [x] Các ca trên là test tích hợp mới trong `AdminUserIntegrationTest` (khoảng 5 ca, gộp ca 403/404 và ca ADMIN-path vào cùng ca nếu gọn); không tạo lớp test mới. Lớp `AdminUserIntegrationTest` đạt (cần Docker); full backend do CI khi mở PR. Không test: ca đồng thời và ca người gọi vừa bị khóa (chỉ xảy ra khi chạy đua; dùng lại đúng mẫu khóa hàng của khóa tài khoản/duyệt tác giả), ca thiếu hàng `roles`.

## Task 2 — Giao diện: nút đổi vai trò trong hộp chi tiết người dùng

**Giai đoạn:** Giao diện (mở sau khi Task 1 được nhận và `plans/admin-user-roles.wireframe.md` được người dùng duyệt)
**Đổi giao diện:** Có
**Đã nhận:** 2026-12-05 — log [Task 2 Giao diện](admin-user-roles.log.md), commit `65df349`. Chưa kiểm: bấm xác nhận cấp/gỡ trên app thật.

### Phạm vi

- Trong hộp chi tiết (`Dialog` của `AdminUsersPage`, phần nút hành động cạnh nút Khóa/Mở khóa): thêm một nút **“Cấp quyền kiểm duyệt”** (người dùng chưa có MODERATOR) hoặc **“Gỡ quyền kiểm duyệt”** (đã có).
- Ẩn nút khi người dùng đang xem có vai trò ADMIN.
- Bấm nút mở `AlertDialog` xác nhận (dùng lại `AlertDialog` có sẵn trong trang). Gỡ quyền dùng biến thể `destructive` và nói rõ người đó bị đăng xuất.
- Xác nhận → gọi `PUT`/`DELETE` qua `request` sẵn có; thành công: cập nhật `selected` bằng `data` trả về (huy hiệu vai trò đổi ngay — đây là phản hồi thành công, trang không có kênh thông báo thành công riêng, giống luồng khóa tài khoản) và tải lại danh sách (`refresh()`); trong lúc chờ nút bị vô hiệu (dùng chung state `loading` như nút khóa).
- Lỗi: `setError(adminErrorText(e, language, ...))` — lỗi hiện trong hộp chi tiết qua `errorText` (dòng ~467), cùng cách luồng khóa tài khoản. Thêm 2 mã vào map `byCode` của `adminErrors.ts`.
- Copy của nút/hộp xác nhận viết inline `vi ? '…' : '…'` như các chỗ khác trong trang (vd. dòng ~434), không thêm vào `data/managementI18n.ts`.

### Quy tắc nghiệp vụ và mã lỗi

| Trường / tình huống | Ràng buộc | HTTP / mã lỗi | Copy hiển thị |
|---|---|---|---|
| Người đang xem là ADMIN | Không hiện nút | — | — |
| `ROLE_NOT_ASSIGNABLE` | Không xảy ra từ UI (luôn gửi MODERATOR); vẫn có copy | 400 | `byCode.ROLE_NOT_ASSIGNABLE` |
| `ADMIN_ROLES_IMMUTABLE` | Người đó vừa được nâng ADMIN ở nơi khác | 409 | `byCode.ADMIN_ROLES_IMMUTABLE` |
| `ACCESS_DENIED` / 403 | Admin vừa bị khóa hoặc mất quyền | 403 | Copy 403 sẵn có (`byStatus`) |
| `USER_NOT_FOUND` | Copy sẵn có của trang | 404 | (sẵn có) |
| Lỗi mạng / 5xx | Copy lỗi chung sẵn có của trang | — | (sẵn có) |

### Kế hoạch thực thi

- **File cần đụng:** `AdminUsersPage.tsx` — state `pendingRole` (giống `pending` của khóa tài khoản) + hàm gọi API; nút trong khối nút của `Dialog` (gần dòng ~512, nút `lockOne`); `AdminUsersPage.test.tsx` — ca mới; `adminErrors.ts` — 2 mã.
- **Phần dùng lại:** `request`, `AlertDialog`, `Button`, `roleBadges`, `refresh`, `loading`/`setError`/`errorText`, class `touch` của nút hiện có.
- **Bẫy đã biết:** `selected` lấy từ `GET /{id}`; cập nhật bằng `data` trả về thay vì gọi lại GET. Không mở hai `AlertDialog` cùng lúc (khóa và vai trò dùng state riêng, chỉ một cái mở).

### Copy vi/en

| Khóa / trạng thái | vi | en |
|---|---|---|
| Nút cấp | Cấp quyền kiểm duyệt | Grant moderator role |
| Nút gỡ | Gỡ quyền kiểm duyệt | Remove moderator role |
| Tiêu đề xác nhận cấp | Cấp quyền kiểm duyệt? | Grant moderator role? |
| Mô tả xác nhận cấp | {tên} sẽ có quyền kiểm duyệt nội dung và xử lý báo cáo sau khi tải lại trang hoặc đăng nhập lại. | {name} will be able to moderate content and handle reports after reloading the page or signing in again. |
| Tiêu đề xác nhận gỡ | Gỡ quyền kiểm duyệt? | Remove moderator role? |
| Mô tả xác nhận gỡ | {tên} sẽ mất quyền kiểm duyệt và bị đăng xuất khỏi mọi thiết bị. | {name} will lose moderator access and be signed out on every device. |
| Nút xác nhận | Cấp quyền / Gỡ quyền | Grant / Remove |
| `ROLE_NOT_ASSIGNABLE` | Vai trò này không thể thay đổi tại đây. | This role cannot be changed here. |
| `ADMIN_ROLES_IMMUTABLE` | Không thể đổi vai trò của tài khoản quản trị. | Administrator accounts' roles cannot be changed. |
| Lỗi chung (mã không có trong `byCode`, không có câu theo HTTP) | Không thể đổi vai trò | Could not change the role |

### UI

- Bám [`docs/design/UI_GUIDE.md`](../docs/design/UI_GUIDE.md) và các nút sẵn có trong hộp chi tiết; nút vai trò dùng biến thể `outline` (cấp, icon `ShieldPlus`) / `outline` + chữ `text-danger` (gỡ, icon `ShieldMinus`) — người dùng chốt ở wireframe 2026-12-05.
- Trạng thái: thường, đang gửi (nút vô hiệu như nút khóa; không thêm chữ “Đang lưu…”), lỗi (khối `errorText` trong hộp chi tiết), ẩn với ADMIN.
- Mobile: khối nút trong `Dialog` xuống dòng, nút rộng đủ chạm (class `touch` sẵn có).
- Màu chỉ dùng token có sẵn của theme (không thêm cặp chữ/nền mới), nên không phát sinh cặp tương phản mới cần tính.

### Xong khi

- [x] Wireframe `plans/admin-user-roles.wireframe.md` (desktop + mobile, trạng thái thường/đang gửi/lỗi/ẩn với ADMIN) được người dùng duyệt trước khi code.
- [x] Người dùng chưa có MODERATOR: thấy nút cấp → xác nhận → gọi `PUT /api/v1/admin/users/{id}/roles/MODERATOR`, huy hiệu MODERATOR hiện ngay.
- [x] Người dùng có MODERATOR: nút gỡ → xác nhận → gọi `DELETE`, huy hiệu biến mất.
- [x] Người dùng có ADMIN: không có nút. (unit test; chưa kiểm bằng mắt — xem log)
- [x] Lỗi 409 `ADMIN_ROLES_IMMUTABLE` hiện đúng copy vi/en.
- [x] `AdminUsersPage.test.tsx` có các ca trên (khoảng 4 ca) và cả file đạt; `npm run build` trong `app/` đạt (không chạy full `npm test`).
- [x] Kiểm bằng mắt hộp chi tiết: dark/light × một desktop + một mobile, một lượt.

## Tự rà soát (Claude)

Rà 2026-12-05, đối chiếu code thật; thân spec đã sửa theo các điểm dưới.

Đúng (không đổi): endpoint `@PreAuthorize("hasRole('ADMIN')")` + `@AuthenticationPrincipal Jwt` (`AdminUserController:66–70`); `findAllByIdForAdminStatusUpdate` khóa bi quan `order by user.id` (`UserRepository:46–48`); `userRoles` `orphanRemoval = true` (`User:47`); `addRole` luôn `new UserRole` (`User:116`); type mismatch → 400 `VALIDATION_ERROR` (`GlobalExceptionHandler:70–76`); `isTokenActive` ở `JwtConfiguration:88`; refresh đọc `rolesOf` từ DB (`AuthServiceImpl:123`); MODERATOR có sẵn trong bảng `roles` (V1:64); CORS cho phép `PUT`/`DELETE` (`SecurityConfiguration:174`); không có cột “giao việc cho moderator” nào (chỉ `reviewed_by`/`handled_by` là lịch sử) nên gỡ quyền không để lại việc treo.

- Thiếu — `roleRepository.findByName` trả `Optional` (`RoleRepository:15`), spec gọi như trả `Role` — đã thêm `orElseThrow(INTERNAL_ERROR)` + dòng bảng mã lỗi.
- Thiếu — admin tự đổi mình: `Set.of(actorId, userId)` sẽ ném lỗi khi trùng — đã thêm bẫy, dùng `List.of` như `AdminAuthorApplicationServiceImpl:73`.
- Thiếu — mã lỗi khi vi phạm unique là `DATA_CONFLICT` (`GlobalExceptionHandler:78–84`, `ErrorCode:134`) — đã ghi rõ.
- Thiếu — các dòng bảng `abc` → 400 và “người bị khóa → 200” chưa có ở “Xong khi” — đã thêm (gộp vào ca sẵn có); ghi rõ ca chạy đua không test.
- Thừa — chạy `AdminAuthorApplicationIntegrationTest`: module không sửa code khóa hàng dùng chung, chỉ gọi lại hàm repository — đã bỏ khỏi “Xong khi” (đúng ngân sách).
- Để ngỏ — “trả `getUserDetails` hoặc dựng từ entity” — đã chốt gọi `getUserDetails` (cùng class nên chạy trong transaction ghi, thấy vai trò mới).
- Sai — khóa copy `adminRole.*`: `adminErrors.ts` là map `byCode` theo mã lỗi, không có khóa kiểu này — đã đổi sang `byCode.<MÃ>`; copy nút/hộp xác nhận viết inline `vi ? :` như trong trang.
- Thừa — copy “Thành công cấp/gỡ”: trang không có kênh thông báo thành công (luồng khóa cũng không) — đã bỏ, huy hiệu đổi ngay là phản hồi; bỏ chữ “Đang lưu…”, dùng `loading` sẵn có.
- Sai — copy mô tả cấp quyền “làm mới phiên kế tiếp” khó hiểu với admin; thực tế người được cấp có quyền ngay khi tải lại trang (frontend gọi `/auth/refresh` khi khởi động, `rolesOf` đọc DB) hoặc đăng nhập lại, hoặc tự động khi access token hết hạn (≤ 15 phút) — đã đổi copy thành “sau khi tải lại trang hoặc đăng nhập lại”.

### Diễn giải chờ chốt

1. Chỉ cấp/gỡ **MODERATOR** qua ứng dụng (AUTHOR giữ luồng duyệt đơn, LEARNER mặc định). **Khuyến nghị: giữ.**
2. **Không đổi vai trò của tài khoản đang là ADMIN** (kể cả gỡ MODERATOR khỏi một admin) — đơn giản, tránh admin tự hạ quyền nhau. **Khuyến nghị: giữ.**
3. **Gỡ MODERATOR thì đăng xuất người đó khỏi mọi thiết bị** để mất quyền ngay, thay vì chờ tới 15 phút. **Khuyến nghị: giữ.**
4. **Cho đổi vai trò khi tài khoản đang bị khóa** (khóa không đăng nhập được, vai trò có hiệu lực khi mở khóa). **Khuyến nghị: giữ.**
5. Copy mô tả cấp quyền mới (xem bảng Copy). **Khuyến nghị: dùng bản mới.**

### Đề xuất ngoài spec (không chặn chốt)

1. **Lịch sử đổi vai trò** (ai đổi, lúc nào) hiện trong hộp chi tiết: giúp truy vết khi có tranh chấp quyền. Công sức: 1 bảng Flyway + 1 truy vấn + một khối UI, khoảng nửa ngày. Khuyến nghị: tách module sau.
2. **Thông báo cho người được cấp/gỡ quyền**: cần module thông báo (chưa có, cùng đề xuất diễn đàn ở `PLAN.md`). Khuyến nghị: tách module sau, gộp với module thông báo.

## Quyết định của người dùng

Chốt theo: spec sau tự rà (2026-12-05). Người dùng chốt giữ cả 5 “Diễn giải chờ chốt”; 2 đề xuất ngoài spec để module sau.
