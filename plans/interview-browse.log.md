# Nhật ký interview browse

Trạng thái chính thức: xem [`PLAN.md`](PLAN.md). Spec: [`interview-browse.md`](interview-browse.md). Wireframe: [`interview-browse.wireframe.md`](interview-browse.wireframe.md).

## Bắt đầu từ đây (cập nhật 2026-12-04)

- **Task tiếp:** cuối module — đồng bộ spec + PR khi người dùng yêu cầu · Giao diện: Không
- Task 1 + 2 đã nhận (2026-12-04), commit cục bộ trên `feature/interview-browse` (chưa push).
- Mọi thay đổi `app/` chưa commit sau `d2a5e9a` (token, primitive, Blogs, Courses, `App.tsx`, …) là của ui-redesign (`plans/ui-redesign.md`), không thuộc module này.

## Quyết định người dùng chưa có trong spec

- 2026-12-04 — (ngoài module này, thuộc `course-ai-tutor`) Hội thoại Gia sư AI lưu `sessionStorage` (theo bài, xóa khi mất phiên, lượt đang stream khôi phục thành “đã dừng”); không lưu server. Đã làm (xem nhật ký). Tác giả gỡ học viên: không làm.

- 2026-12-04 — Bỏ Codex review cho Task 1 + 2 (Codex lỗi 503 tài khoản model, 3 lần).
- 2026-12-04 — Chốt 2 tầng; duyệt spec + wireframe; bỏ vòng Codex phản biện spec, triển khai luôn Task 1 + 2 rồi đưa Codex review/test.
- 2026-12-03 — Làm lại giao diện ôn phỏng vấn theo javabuilder.online/interview: thẻ chủ đề có hình/icon, vào chi tiết ôn nhiều câu; giảm cảm giác “nhiều chữ”.

## Câu hỏi mở cho người dùng

- (không)

## Lệch khác spec

- Breadcrumb `/interview/:id` không có logo chủ đề (DTO `Published.topic` không mang icon; tránh gọi thêm `topics`).
- `?q=` không nằm trong các câu đã tải (kể cả câu ở trang 2 của danh sách >50) → mở câu đầu, không gọi detail.
- `/interview/questions` gọi thêm `topics()` để lấy logo cho thẻ; lỗi thì thẻ hiện chữ viết tắt.

## Nhật ký phiên
### 2026-12-04 — Google login lỗi chung (người dùng hỏi, không sửa code)
- Nguyên nhân: đồng hồ Windows chậm ~75 s (dịch vụ `w32time` Stopped/Manual) > dung sai 60 s khi kiểm `iat` của ID token → `OAuth2LoginFailureHandler` → `OAUTH2_AUTHENTICATION_FAILED`. Key Google vẫn hợp lệ (thử mã giả ra `invalid_grant`).
- Cách sửa đã đưa người dùng: bật đồng bộ giờ tự động / `w32tm /resync`. Server đã trả về cấu hình thường sau khi bật log debug tạm.
- Ngoài phạm vi: failure handler không log nguyên nhân (`exception.getMessage()`), nên lần sau khó dò.
### 2026-12-04 — Gia sư AI giữ hội thoại trong tab (người dùng giao thẳng, thuộc `course-ai-tutor`)
- Nhánh `feature/ui-redesign` (tạo từ interview-browse, commit `fb01fdf` gom toàn bộ ui-redesign dở của phiên khác).
- `LessonTutorSheet.tsx` lưu/khôi phục `sessionStorage` khóa `techverse-tutor:<course>:<lesson>`, tối đa 20 lượt, lượt đang stream → “đã dừng”; `App.tsx` gọi `clearTutorHistory()` (`courseService.ts`) khi không còn đăng nhập (đăng xuất, mọi thiết bị, hết phiên, callback Google).
- Lệch khác spec: spec ghi “không lưu hội thoại” — vẫn không lưu server; khóa không theo user (xóa khi mất phiên thay thế).
- Test: `LessonTutorSheet.test.tsx` + `App.courses.test.tsx` 14/14, build đạt. Chưa kiểm bằng mắt.
- Bài học: `courseService.ts` trộn LF/CRLF — Edit chuẩn hóa cả file (diff 532 dòng); sửa bằng Python giữ byte gốc.
### 2026-12-04 — Nhận Task 1 + 2, commit
- Commit cục bộ `c698cae` (feat interview), `ae21cac` (compose/nginx), `d2a5e9a` (plans); không chạy lại test (đã kiểm phiên trước).
- File ui-redesign do phiên khác sửa song song, để ngoài commit.
- Hỏi đáp (không sửa code): tác giả không gỡ được học viên (ngoài phạm vi `author-payout.md:26`); chat Gia sư AI giữ khi đóng ô chat, mất khi đổi bài/tải lại (đúng spec `course-ai-tutor.md`). Learner demo `anh.hoang@`, author demo `duc.pham@techverse.test`.
- Tài khoản kiểm duyệt viên trong DB compose: `ha.tran@techverse.test` / mật khẩu như admin (`12345678`); RUNBOOK còn ghi `moderator@techverse.test` (không có trong DB) — chưa sửa.

### 2026-12-04 — Chạy cả bộ bằng docker compose (người dùng giao thẳng, ngoài spec)
- `compose.yaml` thêm service `web` (`app/Dockerfile`: build Vite → nginx, `app/nginx.conf` fallback SPA); `server` lấy `env_file: .env`, mặc định DB `root`/`application-dev.yaml`; volume đổi được qua `POSTGRES_VOLUME`. Trước đó compose hỏng: đòi `POSTGRES_PASSWORD`/`PASSWORD_RESET_SECRET` mà `.env` không có, thiếu biến Google.
- Chạy thử project `techverse-try` (cổng 13000/18080, volume rỗng): server khởi động 43 s, `/interview-questions/topics` 200, web `/` + deep link 200, CORS đúng origin, bundle trỏ đúng API; đã `down -v`. RUNBOOK đã ghi cách.
- Người dùng nhờ chuyển hẳn: `pg_dump` sao lưu (scratchpad), `.env` thêm `POSTGRES_VOLUME` (volume của container `techverse`), dừng backend IntelliJ + Vite + `techverse`/`techverse-redis` (restart=no), `docker compose up -d --build` → 12 user, 7 chủ đề/8 câu như cũ, API + web 200.

### 2026-12-04 — Kiểm khi đăng nhập + cảm ứng
- Script Playwright tạm (scratchpad, tài khoản `visual.*@techverse.test` tự đăng ký, đã xóa khỏi DB dev): desktop 1440 đăng nhập — 7 thanh tiến độ, 2 lối tắt, đánh dấu đã ôn 0→1 + vòng tròn cột trái, đáp án mẫu, khung AI + hạn mức; bỏ đánh dấu lưu đúng (DB `reviewed_at` null).
- Điện thoại cảm ứng 390 (`pointer: coarse`): `/interview`, trang ôn, ngăn kéo — không cuộn ngang, không control < 44px, không chữ tràn; chạm hàng → đổi `?q=`, ngăn kéo tự đóng.
- Sửa: ngăn kéo mobile focus câu đang mở thay vì ô tìm (bàn phím ảo che danh sách).
- Ca “redirects ADMIN and MODERATOR” lỗi ổn định (App khởi động lạnh > 1 s mặc định của `waitFor`, kể cả chỉ chạy ca cũ) → `timeout: 5000`. `InterviewPages.test.tsx` 11/11 ×2, `HomePage.test.tsx` 5/5, build đạt.

### 2026-12-04 — Task 1 + Task 2
- BE: `GET /interview-questions/topics` (`PublishedInterviewService.topics`, Criteria group by dùng `visible()`); `InterviewPracticeIntegrationTest` 11/11, `InterviewPracticeControllerTest` 4/4.
- FE: `InterviewTopicsPage` (`/interview`), `InterviewStudyPage` (`/interview/topics/:topicId`), danh sách phẳng → `/interview/questions`, `InterviewQuestionBody` tách trong `InterviewDetailPage`.
- `InterviewPages.test.tsx` 11/11 (lần chạy lạnh đầu ca chuyển hướng staff lỗi timeout `waitFor`, 2 lần sau đạt), `HomePage.test.tsx` 5/5, `tsc` + `npm run build` đạt.
- Mắt (Playwright, khách): `/interview` + trang ôn 1440 dark (ảnh); 390px: không cuộn ngang, 1 cột, nút danh sách thay cột trái; số nhấn light #0056d2/#f9fafb, dark #38bdf8/#111827.

### 2026-12-03 — Khảo sát mẫu, viết spec + wireframe
- Xem javabuilder `/interview`, `/interview/<danh mục>`, `/interview/<danh mục>/<bộ>` (Chrome người dùng đã đăng nhập): 3 tầng, trang bộ câu 2 cột, tiến độ, Câu trước/tiếp.
- TechVerse hiện: lưới thẻ câu hỏi toàn chữ; `topics` đã có `description` + `icon` (simple-icons); thiếu endpoint đếm theo chủ đề → Task 1.
- DB dev: 8 câu PUBLISHED / 7 chủ đề.
