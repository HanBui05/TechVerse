# Interview browse — ôn phỏng vấn theo chủ đề

Trạng thái: xem [`PLAN.md`](PLAN.md). Spec do Claude viết; Codex chỉ ghi vào mục “Phản hồi” (D-030).

**Mục tiêu:** Đổi phần ôn phỏng vấn của học viên từ “lưới câu hỏi toàn chữ” thành hai tầng giống javabuilder.online/interview: (1) trang tổng quan theo **chủ đề** có logo, số câu, cấp độ; (2) trang **ôn theo chủ đề** hai cột (danh sách câu bên trái, câu đang ôn bên phải, nút câu trước/tiếp). Giữ nguyên cơ chế ôn chủ động hiện có (ẩn gợi ý/đáp án mẫu tới khi bấm, đánh dấu đã ôn/lưu, AI nhận xét).
**Làn:** Đầy đủ

## Khảo sát trang mẫu (2026-12-03)

Xem bằng trình duyệt có đăng nhập của người dùng; chỉ lấy bố cục, không lấy logo/chữ/code (luật `UI_GUIDE.md`).

- `/interview`: hero (chip kicker → H1 có một từ màu nhấn → mô tả → thanh 3 số liệu: câu hỏi, chủ đề, cấp độ → ô tìm chủ đề), logo công nghệ mờ trang trí hai bên. Lưới 3 cột thẻ **danh mục**: ô logo 48px, số câu to màu nhấn ở góc phải, tên 16/700, mô tả 2 dòng, chip cấp độ, chân thẻ “Xem chi tiết →”.
- `/interview/<danh mục>`: thẻ đầu trang (logo + tên + mô tả, 2 ô số liệu “bộ câu hỏi”, “câu hỏi”), card bộ lọc chip cấp độ, danh sách **bộ câu hỏi** dạng hàng (chip cấp độ + độ khó, tên, mô tả, tag, số câu bên phải).
- `/interview/<danh mục>/<bộ>`: thanh trên (Quay lại + tên bộ + tiến độ `0/4 (0%)`); **hai cột**: trái 270px (tìm câu, tab Tất cả/Dễ/TB/Khó/Chưa học, danh sách câu có vòng tròn trạng thái, câu đang mở tô màu); phải: “Câu 1/4” + chip độ khó + nút “Đánh dấu đã học”, tiêu đề câu, đáp án hiện sẵn (markdown, code, bảng), cuối trang “Câu trước / Câu tiếp theo”.

**Ánh xạ sang TechVerse:** trang mẫu có 3 tầng (danh mục → bộ → câu); TechVerse chỉ có chủ đề → câu (không có thực thể “bộ câu hỏi”). Spec này làm **2 tầng**: tầng danh mục = chủ đề (`topics` đã có `description`, `icon` logo simple-icons), tầng bộ + câu gộp thành trang ôn theo chủ đề. Thêm thực thể “bộ câu hỏi” = đổi DB + luồng tác giả + kiểm duyệt → ngoài phạm vi (đề xuất ở cuối). Khác trang mẫu có chủ ý: đáp án **không** hiện sẵn (giữ ôn chủ động + AI nhận xét, điểm mạnh hiện có).

## Đường dẫn thuộc module

- `server/src/main/java/com/techverse/server/controller/PublishedInterviewController.java`
- `server/src/main/java/com/techverse/server/service/impl/PublishedInterviewService.java`
- `server/src/main/java/com/techverse/server/repository/InterviewQuestionRepository.java` (nếu cần truy vấn đếm)
- `server/src/main/java/com/techverse/server/dto/response/` — DTO response của interview (record lồng nếu đặt được)
- `server/src/test/java/**/interview/InterviewPracticeIntegrationTest.java`, `InterviewPracticeControllerTest.java` (lớp test sẵn có của phần học viên)
- `app/src/pages/Interview/**`, `app/src/services/interviewService.ts`, `app/src/types/interview.ts`, `app/src/data/interviewI18n.ts`, `app/src/App.tsx` (route)

## Ngoài phạm vi

- Thực thể “bộ câu hỏi”, tag, thứ tự câu do tác giả sắp; thêm ảnh/tải ảnh mới (chỉ dùng logo simple-icons sẵn có + icon lucide).
- Trang Author/Moderator ôn phỏng vấn; trang Admin taxonomy (chọn logo đã có).
- Đổi giao diện các module khác (bài viết, khóa học, luyện tập…) — áp dụng sau nếu người dùng thích kết quả.
- Đổi API cũ `list/detail/answer/mark/feedback` (chỉ thêm endpoint mới).

## Ràng buộc

- Được đổi API: Có (chỉ **thêm** `GET /api/v1/interview-questions/topics`). Được đổi DB (Flyway mới): Không.
- Giữ nguyên hành vi hiện tại: Có — khách xem được câu hỏi, gợi ý/đáp án/đánh dấu/AI vẫn cần đăng nhập; link cũ `/interview/:id` vẫn mở được.
- Điều kiện “câu công khai” dùng đúng `PublishedInterviewService.visible()` (PUBLISHED + tác giả active + không bị đình chỉ); số đếm ở trang tổng quan phải khớp số câu `list` trả về cho cùng chủ đề.

## Task 1 — Endpoint tổng quan chủ đề

**Giai đoạn:** Backend
**Đổi giao diện:** Không

### Phạm vi

- `GET /api/v1/interview-questions/topics` (khách được gọi): mỗi chủ đề **đang hoạt động** có ≥1 câu công khai → `{ id, name, description, icon, total, levels: { EASY, MEDIUM, HARD }, reviewed }`. `reviewed` = số câu công khai của chủ đề mà người gọi đã đánh dấu đã ôn (`reviewedAt` khác null); khách → `null`. Sắp xếp `total` giảm dần, rồi `name`, rồi `id`.
- Một truy vấn gom nhóm (group by topic, level), không N+1; `reviewed` một truy vấn nữa khi có người gọi.

### Quy tắc nghiệp vụ và mã lỗi

| Trường / tình huống | Ràng buộc | HTTP / mã lỗi | Copy hiển thị |
|---|---|---|---|
| Khách | được gọi, `reviewed = null` | 200 | — |
| Token hết hạn/sai | như các endpoint công khai khác (reader) | 401 theo bộ lọc hiện có | — |
| Chủ đề ngừng hoạt động hoặc 0 câu công khai | không có trong danh sách | 200 | — |
| Câu PENDING/HIDDEN, tác giả bị khóa/đình chỉ | không đếm | 200 | — |
| Không có chủ đề nào | `[]` | 200 | Trạng thái rỗng ở frontend |

### Kế hoạch thực thi

- **File cần đụng:** `PublishedInterviewService` — hàm `topics(actor)` dùng `visible()` cho phần đếm (Criteria `multiselect` topic id + level + count, group by) và cho phần `reviewed` (join `InterviewQuestionMark` theo `actor`); `PublishedInterviewController` — `@GetMapping("/interview-questions/topics")` khai báo **trước** `/{id}` cho dễ đọc (Spring ưu tiên đường tĩnh, không xung đột UUID).
- **Phần dùng lại:** `reader(actor)`, `visible()`, `ApiResponse`/`ok(...)`; test vào `InterviewPracticeIntegrationTest` (không tạo lớp mới).
- **Bẫy đã biết:** `options()` hiện trả mọi chủ đề active kể cả 0 câu — giữ nguyên (bộ lọc khác dùng); đếm phải loại tác giả bị đình chỉ giống `list`.

### Xong khi

- [ ] Test tích hợp: khách nhận danh sách đúng số đếm theo cấp độ, `reviewed = null`; câu PENDING và câu của tác giả bị đình chỉ không được đếm; chủ đề 0 câu công khai không xuất hiện; học viên đã đánh dấu 1 câu → `reviewed = 1`.
- [ ] `InterviewPracticeIntegrationTest`, `InterviewPracticeControllerTest` đạt (cần Docker); full backend do CI.

## Task 2 — Giao diện tổng quan + ôn theo chủ đề

**Giai đoạn:** Giao diện (sau Task 1; wireframe [`interview-browse.wireframe.md`](interview-browse.wireframe.md) phải được người dùng duyệt trước khi code)
**Đổi giao diện:** Có

### Phạm vi

- `/interview` → **trang tổng quan** (thay lưới câu hỏi hiện tại): hero + thanh số liệu + ô tìm chủ đề (lọc phía client theo tên/mô tả) + lưới thẻ chủ đề. Học viên đăng nhập có thêm hàng lối tắt “Câu đã lưu”, “Câu đã ôn” và tiến độ trên từng thẻ.
- `/interview/topics/:topicId` → **trang ôn theo chủ đề** hai cột; câu đang mở nằm trong query `?q=<id>` (mặc định câu đầu danh sách) để F5/chia sẻ giữ nguyên câu.
- `/interview/questions` → danh sách phẳng hiện có (bộ lọc chủ đề/cấp độ/từ khóa/đã lưu/đã ôn), giữ nguyên chức năng — đích của lối tắt và của “tìm trong mọi câu hỏi”.
- `/interview/:id` (link cũ) vẫn mở trang chi tiết hiện có, thêm breadcrumb `Ôn phỏng vấn › <chủ đề>` (link sang trang ôn chủ đề với `?q=<id>`).
- Phần câu đang ôn (gợi ý, đáp án mẫu, đánh dấu, lưu, AI nhận xét, hạn mức) dùng chung một component giữa trang ôn chủ đề và `/interview/:id`, không viết hai lần.

### Quy tắc nghiệp vụ và mã lỗi

| Trường / tình huống | Ràng buộc | HTTP / mã lỗi | Copy hiển thị |
|---|---|---|---|
| `/interview/topics/:topicId` không có trong `topics` (ngừng hoạt động/0 câu/sai id) | không gọi `list` | — | `topicGone` + nút về tổng quan |
| `?q=` không thuộc chủ đề / đã ẩn | bỏ qua, mở câu đầu, thay URL (`replace`) | 404 `INTERVIEW_QUESTION_NOT_FOUND` từ detail → như trên | — |
| Danh sách trái > 50 câu | `list` trang 50, nút “Tải thêm” nối tiếp | — | `loadMore` |
| Tab “Chưa ôn” | lọc phía client trên các câu đã tải (`viewer.reviewed = false`); chỉ hiện khi đăng nhập | — | `tabUnreviewed` |
| Đánh dấu đã ôn ở cột phải | cập nhật vòng tròn ở cột trái và thanh tiến độ ngay (lạc quan, lỗi thì hoàn tác như hiện tại) | lỗi như hiện có | như hiện có |
| Khách bấm gợi ý/đáp án/AI | như hiện có (chuyển `/login` kèm `returnTo` = URL trang ôn có `?q=`) | 401 | như hiện có |
| Lỗi tải `topics`/`list` | khối lỗi + Thử lại | 5xx/mạng | `loadError` sẵn có |

### Kế hoạch thực thi

- **File cần đụng:** `InterviewListPage.tsx` → giữ làm `/interview/questions`; file mới `InterviewTopicsPage.tsx` (tổng quan) và `InterviewStudyPage.tsx` (ôn chủ đề) vì là route mới; `InterviewDetailPage.tsx` → tách phần thân câu thành component export trong chính file này, `InterviewStudyPage` import lại; `interviewService.ts` + `types/interview.ts` thêm `topics()`; `interviewI18n.ts` thêm copy; `App.tsx` thêm 2 route (khai báo `/interview/topics/:topicId`, `/interview/questions` trước `/interview/:id`).
- **Phần dùng lại:** `TopicIcon` + `useBrandIcons` (`pages/Admin/topicIcons.tsx`, logo nạp lười), `Badge tone`, `interviewLevelTone`, `interviewLevelLabel`, `EmptyState`, `Skeleton`, `SaveToggle`, `MarkdownContent`, chuỗi `touch`.
- **Bẫy đã biết:** `simple-icons` ~5 MB nạp lười — trong lúc chờ hiện chữ viết tắt (hành vi sẵn có của `TopicIcon`); danh sách trái hiển thị câu hỏi dạng chữ thuần (bỏ ký hiệu markdown) tối đa 3 dòng; test App cũ trỏ `/interview` là lưới câu hỏi → chuyển sang `/interview/questions`.

### Copy vi/en

| Khóa / trạng thái | vi | en |
|---|---|---|
| `kicker` | Ôn phỏng vấn | Interview practice |
| `heroTitle` (từ nhấn in đậm màu) | Ôn **phỏng vấn** theo chủ đề | Interview **prep** by topic |
| `heroSubtitle` | Câu hỏi tự luận theo từng công nghệ, có gợi ý, đáp án mẫu và AI nhận xét câu trả lời của bạn. | Open-ended questions for each technology, with hints, sample answers and AI feedback on your answer. |
| `statQuestions` / `statTopics` / `statLevels` | Câu hỏi / Chủ đề / Cấp độ | Questions / Topics / Levels |
| `searchTopics` | Tìm chủ đề… | Search topics… |
| `searchAllQuestions` | Tìm “{q}” trong mọi câu hỏi | Search “{q}” in all questions |
| `questionsCount` | {n} câu hỏi | {n} questions |
| `viewTopic` | Ôn chủ đề này | Study this topic |
| `progress` | Đã ôn {done}/{total} | Reviewed {done}/{total} |
| `shortcutSaved` / `shortcutReviewed` | Câu đã lưu / Câu đã ôn | Saved questions / Reviewed questions |
| `allQuestions` | Xem tất cả câu hỏi | Browse all questions |
| `noTopics` | Chưa có chủ đề nào có câu hỏi. | No topic has questions yet. |
| `noTopicMatch` | Không có chủ đề khớp “{q}”. | No topic matches “{q}”. |
| `topicGone` | Chủ đề không còn hoặc chưa có câu hỏi công khai. | This topic is gone or has no public questions yet. |
| `searchInTopic` | Tìm câu hỏi… | Search questions… |
| `tabAll` / `tabUnreviewed` | Tất cả / Chưa ôn | All / Not reviewed |
| `questionOf` | Câu {i}/{n} | Question {i}/{n} |
| `prev` / `next` | Câu trước / Câu tiếp theo | Previous / Next question |
| `loadMore` | Tải thêm câu hỏi | Load more questions |
| `backToTopics` | Tất cả chủ đề | All topics |

### UI

Bám `UI_GUIDE.md` + `javabuilder-patterns.md` (4.1 đầu trang, 4.3 lưới card, 4.5 danh sách hàng); bố cục chi tiết trong wireframe. Nhấn mạnh hình ảnh thay cho chữ: logo chủ đề (simple-icons) ở mọi thẻ/đầu trang, icon lucide trong ô màu cho số liệu, chip cấp độ màu (`interviewLevelTone`), số câu to màu `accent-text`, glow nền nhẹ ở hero (UI_GUIDE cho phép). Kiểm dark + light, 390px cảm ứng (cột trái thành ngăn kéo/khối gập trên mobile), vùng chạm 44px, tương phản ≥ 4.5:1 cho số màu nhấn và chip trên nền card.

### Xong khi

- [ ] Tổng quan: thẻ đúng số câu/cấp độ từ `topics`; tìm chủ đề lọc đúng; rỗng/lỗi/đang tải đúng wireframe; khách không thấy tiến độ và lối tắt.
- [ ] Ôn chủ đề: chọn câu ở cột trái đổi `?q=`; Câu trước/tiếp đúng thứ tự danh sách đang lọc; đánh dấu đã ôn cập nhật cột trái + tiến độ; F5 giữ câu; `?q=` sai → câu đầu.
- [ ] `/interview/:id` cũ vẫn chạy (gợi ý, đáp án, AI) và có breadcrumb; `/interview/questions` giữ đủ bộ lọc cũ.
- [ ] Kiểm bằng mắt (skill `visual-check`): desktop 1440 + mobile 390, dark + light.
- [ ] `InterviewPages.test.tsx` (+ ca mới cho 2 trang), `HomePage.test.tsx` (có link `/interview`) + `npm run build` đạt (không full `npm test`).

## Đề xuất ngoài spec (không chặn chốt)

- **Bộ câu hỏi (3 tầng như trang mẫu):** tác giả gom câu thành bộ có tên/mô tả/thứ tự; cần bảng mới, màn tác giả + kiểm duyệt. Lợi ích: lộ trình ôn rõ hơn. Công sức: lớn (một module). Tách module sau nếu người dùng muốn.
- **Áp ngôn ngữ thiết kế này cho Bài viết/Khóa học/Luyện tập** (hero có logo, thẻ chủ đề, số liệu dạng icon): làm sau khi người dùng nhận module này.
