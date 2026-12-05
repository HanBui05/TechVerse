# Nhật ký — Icon chủ đề bằng Iconify

Spec: [`topic-icons.md`](topic-icons.md).

## Bắt đầu từ đây (cập nhật 2026-12-06)

- **Task tiếp:** (không có) — module xong, PR Task 1 + 2 đã mở, chờ CI và người dùng merge · Giao diện: Không
- Task 1 đã nhận (2026-12-06); Task 2 đã nhận (2026-12-06); spec đã đồng bộ.
- Nhánh `feature/topic-icons` (từ `main`) chưa có thay đổi của PR #20 — rebase nếu PR #20 merge trước.
- PR có thêm commit giao diện chung (theme mặc định light, sidebar/route chuyển động, cache nginx) có sẵn trong working tree, không thuộc spec này; người dùng bảo commit cùng (2026-12-06).

## Quyết định người dùng chưa có trong spec

- (đã đưa vào spec)
- 2026-12-06: icon cũ `simple-icons:*` hiện đen (Iconify không có màu thương hiệu; code cũ tô bằng hex của gói) → V25 đổi 21 slug sang `logos:*` có màu (`diagramsdotnet`, `leetcode` giữ nguyên); ô tìm icon bỏ `simple-icons` (chỉ `logos,devicon,lucide`), backend vẫn nhận `simple-icons:`.

## Câu hỏi mở cho người dùng

- (không có — xem "Diễn giải chờ chốt" trong spec)

## Nhật ký phiên

### 2026-12-06 — Rà lỗi AI bài tập, phỏng vấn, dàn ý, chatbot khóa học (ngoài module)
- Ghi `log.warn` lý do `AI_OUTPUT_INVALID` (chuỗi tĩnh, không ghi nội dung) ở `ExerciseAiService`, `InterviewAiService`, `AiOutlineService`; 4 prompt (`OUTLINE`, `DRAFT`, `EXERCISE`, `INTERVIEW_DRAFT`) dặn đặt `<`/`>` (vd. `List<String>`) trong backtick vì ngoài backtick commonmark coi là HTML nên cả mục bị loại âm thầm.
- TDD: 4 test mới đỏ (không có cảnh báo / prompt thiếu chữ) rồi xanh; `ai.*`, `ExerciseAiServiceTest`, `InterviewAiServiceTest`, 3 controller test exercise/interview xanh. Chưa commit-push lúc ghi.
- Chatbot khóa học (`LessonTutorService`): quyền đọc bài đúng (bài không preview cần ghi danh), FE render `skipHtml`, giới hạn request có; không thấy lỗi nghiêm trọng. Nhỏ, chưa sửa: `prompts.tutor/options` dựng ngoài `try` trong `begin()` (cả `AiDraftStreamService`), ném lỗi thì rò slot + lượt dùng. Chưa kiểm: cách model thật phản ứng với dặn backtick.
- Chưa sửa (đổi hành vi, chờ người dùng): bước thẩm định bài tập loại hết → báo `AI_OUTPUT_INVALID` và không có lần sửa; nhận xét phỏng vấn dài quá 300/800 ký tự bị loại thay vì cắt.

### 2026-12-06 — Lỗi ngoài module: production báo `AI_OUTPUT_INVALID` khi AI viết bản nháp (đang làm)
- Log production: `AI draft generation=… outcome=AI_OUTPUT_INVALID ms=6177`; server không ghi quy tắc nào bị vi phạm (`validateDraft` và `quickGuard` bỏ lý do) nên chưa biết nguyên nhân.
- Xong: `AiDraftStreamService` ghi `log.warn` quy tắc vi phạm (chuỗi tĩnh, không ghi nội dung bài) ở cả `quickGuard` lẫn `validateDraft`. TDD: `quickGuardLogsWhyItStoppedTheStream` đỏ (danh sách cảnh báo rỗng) rồi xanh; `AiDraftStreamServiceTest` + `AuthorAiControllerTest` xanh. Chưa commit.
- Nguyên nhân (log production): `invalid output: [only ## and ### headings are allowed, …]` hai lần → model chèn heading `#`/`####`+ dù prompt cấm mơ hồ. Sửa: `DRAFT_SYSTEM` cấm nêu tên `#`, `####`–`######` và chỉ cách thay (danh sách/chữ in đậm); thông điệp validator thêm `(found H<n>)` để lần sau biết cấp nào. Test mới ở `AiGeneratedContentValidatorTest`, `AiPromptFactoryTest` (đỏ rồi xanh); 4 lớp AI liên quan xanh.
- Việc dở: sau deploy tạo bản nháp lại; còn lỗi thì đọc dòng `WARN … AI draft generation=…`. Nếu model vẫn chèn H4 thì cân nhắc cho phép H4 ở validator (đổi hành vi, cần người dùng chốt). Luồng dàn ý chưa ghi lý do lỗi.
- Giả thuyết chưa kiểm: model production đổi tiêu đề `##` so với dàn ý, hoặc viết `List<String>` ngoài backtick (bị coi là HTML thô), hoặc khối code thiếu ngôn ngữ. Luồng dàn ý (`AiOutlineService`) cũng chưa ghi lý do, chưa sửa.

### 2026-12-06 — Icon cũ hiện đen: V25 + bỏ simple-icons khỏi ô tìm
- `V25__topic_icon_coloured_logos.sql` đổi 22 id `simple-icons:*` sang `logos:*` (id kiểm qua `api.iconify.design/logos.json`; thêm `springboot` → `logos:spring-icon` cho production). `searchIconify` chỉ tìm `logos,devicon,lucide`; copy `iconHint` bỏ “simple-icons” (spec đã sửa).
- TDD: `TopicIconMigrationTest` đỏ (`simple-icons:docker` chưa đổi) rồi xanh; `topicIcons.test` đỏ (URL còn simple-icons) rồi xanh. `TopicIconMigrationTest` + `AdminTopicIntegrationTest` 19/19; `topicIcons` + `TaxonomyPage` 16/16; build đạt.
- DB dev build lại tới V25: 22 chủ đề `logos:*`, còn `simple-icons:diagramsdotnet`, `simple-icons:leetcode`. Ảnh chip `/blogs` light: logo có màu; `logos:auth0-icon` vốn màu đen (logo thương hiệu đen), `logos:codefactor` nhỏ khó nhìn ở 14 px.

### 2026-12-06 — Nhận Task 2, commit, mở PR
- Người dùng bảo commit + push + mở PR (coi là nhận Task 2). Working tree còn thay đổi giao diện chung không thuộc module (theme light, sidebar pill, route scroll, cache nginx): `vitest` StaffPreferences, Sidebar, `components/ui`, App.auth 194/194 đạt + build đạt rồi commit riêng.

### 2026-12-06 — Task 2 Giao diện
- `@iconify/react` 6.0.5 thay `simple-icons`; `fallback` của `Icon` hiện cả lúc đang tải lẫn tải lỗi/id không có (đọc `iconify.d.ts`) → dùng cho chữ cái đầu. `TopicIcon` thêm `compact` (chip/Badge/link, chữ cái trong ô tròn `bg-current/15`); bỏ `topicIcon`, `useBrandIcons`, `iconFill`, `searchIcons`, `suggestIcons`.
- `POPULAR` 106 id, kiểm từng id qua `api.iconify.design/<bộ>.json` (0 thiếu).
- TDD: test mới đỏ (thiếu `searchIconify`; thẻ/chip chưa có `data-icon`) rồi xanh. `npx vitest run` 11 file (topicIcons, TaxonomyPage, ArticleCard, BlogsPage, BlogDetailPage, SavedArticlesPage, CoursesPage, CourseOverviewPage, MyCoursesPage, HomePage, InterviewPages): 81/81 đạt. `npm run build` đạt; chunk lớn nhất trước: `simple-icons` 5,29 MB (+ `index` 540 KB); sau: `index` 551 KB, không còn chunk `simple-icons`.
- Lệch khác spec: test chip khóa học + thẻ khóa học gộp vào `CoursesPage.test.tsx`; mock `@iconify/react` thành `<span data-icon>` (ô icon `aria-hidden` nên khẳng định theo `data-icon`, không theo `aria-label`).
- Tự review (code-review medium): 5 phát hiện. Sửa 4: bài liên quan không ảnh bìa dùng ô trung tính + `BookOpen` thay logo chủ đề (bài liên quan có thể chỉ chung thẻ; lệch wireframe 2-4); gợi ý cũ còn sót khi tên rỗng; bỏ kết quả tìm đã hủy; thêm `min-w-11` cho nút Bỏ icon/Thử lại. Bỏ 1: "tên tiếng Việt làm Iconify 4xx" sai (curl trả 200 cho `Cơ sở dữ liệu`, `C`, `C#`). Chạy lại TaxonomyPage + BlogDetailPage 18/18, build đạt.
- Kiểm bằng mắt (Playwright MCP, `docker compose up -d --build server`; Vite của người dùng kẹt `504 Outdated Optimize Dep` → chạm mtime `vite.config.ts` cho Vite tự khởi động lại): `/admin/topics` dialog — gợi ý 96, tìm `spring` 11 kết quả, rỗng, lỗi (chặn route 503) + Thử lại, lưu `logos:spring-icon`; desktop light (ảnh) + dark (đo), mobile cảm ứng 390 light/dark: lưới 4 cột, không tràn, mọi control ≥ 44 px. `/blogs` (học viên seed): dark desktop (ảnh), light desktop, mobile cảm ứng 390 light/dark: 23 chip đủ icon, chip ≥ 44 px, không cuộn ngang. Chưa kiểm bằng mắt ô ảnh bìa trống (mọi bài dev có ảnh bìa; ảnh Cloudinary 404 có sẵn, ngoài phạm vi) — đã có unit test.

### 2026-12-05 — Task 1 Backend (đã nhận 2026-12-06)
- V24 (nới `varchar(100)`, tiền tố `simple-icons:`, CHECK `topics_icon_check`); `@Size(100)` + `@Pattern` cùng message ở 2 DTO; `Topic.icon` length 100; `ArticleTaxonomyResponse.icon` (tag luôn null) qua repository + course service.
- TDD: `TopicIconMigrationTest` đỏ đúng lý do (`docker` chưa đổi) rồi xanh.
- `./gradlew test --tests TopicIconMigrationTest --tests AdminTopicIntegrationTest --tests InterviewPracticeIntegrationTest --tests PublishedArticleIntegrationTest --tests SavedArticleIntegrationTest --tests PublishedCourseIntegrationTest`: 59/59 đạt (1+18+11+16+8+5).
- Lệch khác spec: `TopicIconMigrationTest` đặt ở gói `admin`; thêm `@Size(max=100)` (regex không giới hạn độ dài) cùng message để field `icon` luôn một thông điệp. Chưa kiểm: full backend (CI).
- Tự review (code-review medium): 0 bug, 2 nit — PLAN.md lệch trạng thái (đã sửa); frontend tạm hỏng tới Task 2 (đúng Ràng buộc, không sửa).

### 2026-12-05 — Viết spec
- Người dùng chọn hướng Iconify sau khi thấy icon chủ đề sai (thẻ công khai băm tên ra icon lucide ngẫu nhiên; `simple-icons` một màu, thiếu Java/AWS/C#/OpenAI).
- Spec viết + tự rà một lượt; đo: chunk `simple-icons` 5,29 MB (gzip 2,17 MB); Iconify `logos` 2.093, `devicon` 1.202, `lucide` 2.177, `simple-icons` 3.476 icon.
