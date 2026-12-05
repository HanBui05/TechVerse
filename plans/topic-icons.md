# Icon chủ đề bằng Iconify

Trạng thái: xem [`PLAN.md`](PLAN.md). Spec do Claude viết và tự rà một lượt (D-031, 2026-12-05; skill `plan-review`).

**Mục tiêu:** Admin chọn icon cho chủ đề từ các bộ icon của Iconify. Bộ `logos` và `devicon` cho logo đủ màu, đúng công nghệ, có cả Java, Spring, C#, AWS, OpenAI. Bộ `lucide` dùng cho chủ đề trừu tượng. Mọi trang công khai hiện **đúng icon admin đã chọn** thay cho icon chọn ngẫu nhiên theo tên. App bỏ gói `simple-icons` khỏi bundle.
**Làn:** Đầy đủ

## Đường dẫn thuộc module

- `server/src/main/resources/db/migration/V24__topic_icon_iconify.sql` (mới)
- `server/src/main/java/com/techverse/server/dto/request/{CreateTopicRequest,UpdateTopicRequest}.java`
- `server/src/main/java/com/techverse/server/dto/response/{ArticleTaxonomyResponse,PublishedCourseSummaryResponse}.java` (thêm `icon` cho topic)
- `server/src/main/java/com/techverse/server/dto/internal/{PublishedArticleRow,SavedArticleRow}.java`
- `server/src/main/java/com/techverse/server/repository/PublishedArticleRepository.java`
- `server/src/main/java/com/techverse/server/service/impl/{PublishedArticleServiceImpl,PublishedCourseServiceImpl,SavedArticleServiceImpl}.java`
- `server/src/test/java/com/techverse/server/admin/AdminTopicIntegrationTest.java`, `.../interview/InterviewPracticeIntegrationTest.java`, các lớp `PublishedArticleIntegrationTest`, `SavedArticleIntegrationTest`, `PublishedCourseIntegrationTest`, `TopicIconMigrationTest` (mới, theo mẫu `ArticlePublicationMigrationTest`)
- `app/package.json`, `app/package-lock.json` (thêm `@iconify/react`, bỏ `simple-icons`)
- `app/src/pages/Admin/{topicIcons.tsx,topicIcons.test.ts,TaxonomyPage.tsx,TaxonomyPage.test.tsx}`
- `app/src/components/articles/{ArticleCard.tsx,ArticleCard.test.tsx}`
- `app/src/pages/Blogs/{BlogsPage,BlogDetailPage}.tsx` + test cùng tên; `app/src/pages/Courses/{CoursesPage,CourseOverviewPage,courseParts}.tsx` + `CoursesPage.test.tsx`, `CourseOverviewPage.test.tsx`
- `app/src/pages/Home/HomePage.tsx`, `app/src/pages/Interview/{InterviewListPage,InterviewStudyPage,InterviewTopicsPage}.tsx` (chỉ đổi cách gọi `TopicIcon`)
- `app/src/types/{articles,courses}.ts`
- `plans/topic-icons.wireframe.md` (mới)

## Ngoài phạm vi

- Icon cho thẻ (tag), cho bài viết hoặc khóa học. Icon trang trí cố định khác (hero trang chủ, sidebar).
- Admin tải SVG riêng lên; tự host Iconify API; lưu SVG vào database.
- Backend kiểm icon có tồn tại thật trong Iconify (không gọi dịch vụ ngoài từ backend).
- Đổi bố cục các trang công khai ngoài ô icon chủ đề.

## Ràng buộc

- **Task 1 và Task 2 phải lên cùng một nhánh, một PR, deploy cùng lúc.** Sau V24, frontend cũ tra `simple-icons:docker` trong map `simple-icons` không thấy nên hiện chữ cái đầu, và ô chọn cũ gửi `docker` bị 400. Giữa hai task, dev local chịu trạng thái này; không deploy riêng Task 1.
- Được đổi API: **Có**. `icon` của chủ đề nhận định dạng mới. Đối tượng `topic` trong API công khai của bài viết và khóa học có thêm `icon`; đây là thay đổi thêm trường, client cũ không vỡ. Được đổi DB (Flyway mới): **Có** (V24).
- Giữ nguyên hành vi hiện tại: **Không** với icon chủ đề. Mọi thứ khác giữ nguyên.
- Định dạng icon: `<bộ>:<tên>`. `<bộ>` ∈ {`logos`, `devicon`, `lucide`, `simple-icons`}. `<tên>` khớp `[a-z0-9]+(-[a-z0-9]+)*`. Tổng độ dài ≤ 100. Bộ `simple-icons` giữ để icon đã lưu vẫn hiện được và để có thêm logo một màu.
- Đã đo ngày 2026-12-05 qua `api.iconify.design/collections`: `logos` có 2.093 icon, `devicon` 1.202, `lucide` 2.177, `simple-icons` 3.476. Bản build hiện tại có chunk `simple-icons` nặng 5,29 MB (gzip 2,17 MB). Trang chủ và các trang phỏng vấn đang tải chunk này.

## Task 1 — Backend: định dạng icon Iconify và trả icon trong API công khai

**Giai đoạn:** Backend
**Đổi giao diện:** Không

### Phạm vi

- Migration V24:
  - Nới cột `topics.icon` lên `varchar(100)`.
  - Đổi mọi giá trị cũ khác null thành `'simple-icons:' || icon`.
  - Thay CHECK `topics_icon_slug_check` bằng CHECK theo định dạng mới.
- `CreateTopicRequest`, `UpdateTopicRequest`: `@Pattern` theo định dạng mới. Giữ cách cắt khoảng trắng hiện có; chuỗi rỗng thành null.
- `topic` trong các API công khai có thêm `icon` (string hoặc null): danh sách và chi tiết bài viết đã xuất bản, bài đã lưu, danh sách và chi tiết khóa học, `topics` trong options công khai của bài viết (`/options`) và khóa học (`/courses/options`; cả hai qua `PublishedArticleRepository.findTopics`/`findCourseTopics`). `tags` không đổi nghĩa (nếu dùng chung record thì `icon` của tag luôn là null).

### Quy tắc nghiệp vụ và mã lỗi

| Trường / tình huống | Ràng buộc | HTTP / mã lỗi | Copy hiển thị |
|---|---|---|---|
| `icon` vắng, null hoặc toàn khoảng trắng | Lưu null (PATCH: null hoặc rỗng thì xóa icon, vắng thì giữ, như hiện tại) | 201 / 200 | — |
| `icon` đúng định dạng, ví dụ `logos:java`, `devicon:spring`, `lucide:layers` | Lưu sau khi cắt khoảng trắng | 201 / 200 | — |
| Định dạng cũ không có bộ (`docker`), bộ ngoài danh sách (`mdi:x`), chữ hoa, URL, `<svg/>`, dài hơn 100 | Từ chối | 400 `VALIDATION_ERROR`, field `icon`, message `Topic icon must be an Iconify id from logos, devicon, lucide or simple-icons` | Trang Admin hiện lỗi chung đang có |
| Tên đúng định dạng nhưng không có thật trong Iconify | Vẫn lưu (backend không gọi ra ngoài) | 201 / 200 | Frontend hiện chữ cái đầu |
| Dữ liệu cũ `docker` lúc chạy V24 | Thành `simple-icons:docker` | — | — |
| Ghi thẳng vào DB sai định dạng | CHECK chặn | lỗi DB | — |
| Quyền | Không đổi: tạo/sửa chủ đề vẫn chỉ ADMIN; API công khai vẫn không cần đăng nhập | như hiện tại | — |

### Kế hoạch thực thi

- **File cần đụng:**
  - `V24__topic_icon_iconify.sql`: `ALTER COLUMN ... TYPE varchar(100)`, `DROP CONSTRAINT topics_icon_slug_check`, `UPDATE`, `ADD CONSTRAINT topics_icon_check CHECK (icon IS NULL OR icon ~ '^(logos|devicon|lucide|simple-icons):[a-z0-9]+(-[a-z0-9]+)*$')`.
  - `ArticleTaxonomyResponse`: thêm `String icon`.
  - `PublishedArticleRepository`: select thêm `topicIcon` ở các truy vấn tuple có `topicName`, và `icon` ở `taxonomy(Tuple)` cho topics.
  - `PublishedCourseServiceImpl`, `PublishedCourseSummaryResponse`: `v.getTopic().getIcon()`.
- **Phần dùng lại:** `Topic.icon` và `AdminTopicServiceImpl` đã trả `icon`. Phỏng vấn (`PublishedInterviewService`) đã trả `topic.icon`, chỉ đổi giá trị nhờ migration.
- **Bẫy đã biết:**
  - `ArticleTaxonomyResponse` có 3 chỗ gọi constructor 2 tham số (`PublishedCourseSummaryResponse:39`, `PublishedCourseServiceImpl:100` và `:320`). Chỗ `:320` là tag, truyền null.
  - Cập nhật test đang khẳng định giá trị cũ: `AdminTopicIntegrationTest.iconIsAnOptionalSlug...` (`docker`, `kubernetes`, danh sách giá trị sai, trong đó có `spring-boot` sẽ thành **sai** vì thiếu bộ) và `InterviewPracticeIntegrationTest:286` (`spring`).
  - Regex Java và regex PostgreSQL phải cùng nghĩa.
  - Từ lúc V24 chạy tới khi Task 2 xong, icon ở Admin, trang chủ, phỏng vấn tạm hiện chữ cái đầu (xem Ràng buộc); không sửa frontend trong Task 1.

### Xong khi

- [x] V24 chạy trên DB có icon cũ: `docker` thành `simple-icons:docker`, null giữ null; CHECK mới chặn `docker`. Kiểm bằng `TopicIconMigrationTest` (Flyway thuần tới V23, chèn dữ liệu, migrate tiếp).
- [x] `AdminTopicIntegrationTest`: tạo, sửa, xóa icon với `logos:java`, `devicon:spring`; mọi giá trị sai trong bảng trả 400.
- [x] `PublishedArticleIntegrationTest`, `SavedArticleIntegrationTest`, `PublishedCourseIntegrationTest`: mỗi lớp thêm một khẳng định `topic.icon` có giá trị ở danh sách; bài viết và khóa học thêm cả `topics[].icon` của options.
- [x] Các lớp `AdminTopicIntegrationTest`, `InterviewPracticeIntegrationTest`, `PublishedArticleIntegrationTest`, `SavedArticleIntegrationTest`, `PublishedCourseIntegrationTest`, `TopicIconMigrationTest` đạt (cần Docker). Full backend do CI chạy khi mở PR.

## Task 2 — Giao diện: ô chọn icon Iconify và hiện đúng icon ở trang công khai

**Giai đoạn:** Giao diện. Chỉ mở sau khi Task 1 được nhận và `plans/topic-icons.wireframe.md` được người dùng duyệt.
**Đổi giao diện:** Có

### Phạm vi

- Thay `simple-icons` bằng `@iconify/react`: icon được tải theo yêu cầu từ Iconify API công khai (`api.iconify.design`, có máy dự phòng sẵn trong thư viện) và lưu đệm trên trình duyệt. Không đóng gói bộ icon vào app. Gỡ gói `simple-icons`.
- `TopicIcon` (trong `topicIcons.tsx`) nhận `icon` (id Iconify) và `name`:
  - Hiện icon đúng màu gốc trong ô vuông hiện có.
  - Hiện chữ cái đầu khi chưa có icon, đang tải, tải lỗi hoặc tên không tồn tại.
  - Bỏ tham số `icons`, bỏ `useBrandIcons`.
- Ô chọn icon trong `TaxonomyPage`:
  - Khi chưa gõ: gợi ý tìm theo tên chủ đề, cộng danh sách phổ biến dạng id Iconify.
  - Khi gõ (debounce bằng `useDebouncedValue`): gọi `GET https://api.iconify.design/search?query=<q>&prefixes=logos,devicon,lucide&limit=96` (không tìm `simple-icons`, quyết định 2026-12-06).
  - Mỗi ô kết quả có nhãn là id. Chọn, bỏ icon, lưu giữ như hiện tại.
- Thẻ và trang chi tiết bài viết, khóa học, cùng chip lọc chủ đề ở `BlogsPage` và `CoursesPage`: thay `topicIcon(name)` (icon lucide chọn theo băm tên) bằng `TopicIcon` với `topic.icon`. Chip "Tất cả" giữ `LayoutGrid`. Xóa `topicIcon`, sau khi grep hết chỗ gọi.
- Types: `ArticleOption` (dùng cho `topic` và chip lọc của cả bài viết lẫn khóa học) thêm `icon?: string | null`; không cần kiểu mới.

### Quy tắc nghiệp vụ và mã lỗi

| Trường / tình huống | Ràng buộc | HTTP / mã lỗi | Copy hiển thị |
|---|---|---|---|
| Tìm icon: mạng lỗi hoặc Iconify trả lỗi | Không chặn lưu chủ đề; giữ icon đang chọn | — | `iconSearchError` + nút `retry` |
| Tìm icon: 0 kết quả | — | — | `iconSearchEmpty` |
| Lưu chủ đề với icon sai (400 từ Task 1) | Hiện lỗi chung đang có của form | 400 `VALIDATION_ERROR` | (copy hiện có) |
| Trang công khai không tải được icon | Hiện chữ cái đầu, không báo lỗi | — | — |

### Kế hoạch thực thi

- **File cần đụng:**
  - `topicIcons.tsx`: thay `loadIcons`, `useBrandIcons`, `searchIcons` bằng `TopicIcon` dùng `@iconify/react` và hàm `searchIconify(query)`. Đổi `POPULAR` sang id Iconify (kiểm từng id có thật qua API trước khi ghi). Bỏ `ALIASES` vì `logos:java` đã có.
  - `TaxonomyPage.tsx`: đổi khối chọn icon (dòng ~460–520).
  - `ArticleCard.tsx`: xóa `topicIcon`. Cập nhật 6 chỗ gọi đã grep: `ArticleCard:35`, `BlogDetailPage:115`, `BlogsPage:135`, `CourseOverviewPage:79`, `courseParts:33` và `:48`, `CoursesPage:141`.
- **Phần dùng lại:** khung ô vuông và `initials()` có sẵn trong `TopicIcon`; `useDebouncedValue`; `Button`, `Input` của shadcn.
- **Bẫy đã biết:**
  - jsdom không gọi được Iconify API. Test phải mock `@iconify/react` và `fetch` của tìm kiếm, và khẳng định theo `aria-label` hoặc nhãn, không theo SVG.
  - Kiểm tên prop fallback hoặc sự kiện tải xong của `@iconify/react` v6 trước khi dùng.
  - Logo nhiều màu không đổi màu theo theme được: logo màu tối (GitHub, Next.js, Vercel) khó thấy ở dark mode. Hướng xử lý: admin chọn bản `simple-icons:` hoặc `devicon:` một màu, vốn theo màu chữ. Ô xem trước trong form cho admin thấy ngay.
  - `iconFill()` không còn dùng thì xóa cùng test của nó.

### Copy vi/en

| Khóa / trạng thái | vi | en |
|---|---|---|
| `iconHint` (chưa gõ) | Gợi ý theo tên chủ đề · gõ để tìm trong hàng nghìn icon (logos, devicon, lucide) | Suggested from the topic name · type to search thousands of icons (logos, devicon, lucide) |
| `iconSearching` | Đang tìm icon… | Searching icons… |
| `iconSearchEmpty` | Không tìm thấy icon phù hợp. Thử từ khóa tiếng Anh, ví dụ "database". | No matching icons. Try an English keyword, e.g. "database". |
| `iconSearchError` | Không tải được danh sách icon. Bạn vẫn có thể lưu chủ đề. | Could not load icons. You can still save the topic. |
| `retry` | Thử lại | Retry |
| `iconCount` | {n} kết quả | {n} results |
| Nhãn khi chưa chọn, nút "Bỏ icon", ô tìm "Tìm icon" | (giữ copy hiện có) | (giữ copy hiện có) |

### UI

- Bám [`docs/design/UI_GUIDE.md`](../docs/design/UI_GUIDE.md). Bố cục form và trang công khai giữ nguyên; chỉ nội dung ô icon đổi. Không thêm cặp màu chữ/nền mới: dùng ô `bg-secondary/70` và `border-border` có sẵn, chữ cái đầu `text-muted-foreground` như hiện tại.
- Lưới kết quả chọn icon: các ô cùng cỡ, có `aria-pressed`, nhãn là id, vùng chạm `pointer-coarse:min-h-11 pointer-coarse:min-w-11`.
- Wireframe cần có: desktop và mobile của khối chọn icon gồm các trạng thái chưa gõ, đang tìm, có kết quả, rỗng, lỗi; một thẻ bài viết và một chip lọc có icon và không có icon.

### Xong khi

- [x] `topicIcons.test.ts`: unit test `searchIconify` (dựng URL đúng, trả danh sách id, ném lỗi khi không phải 200) và `initials`.
- [x] `TaxonomyPage.test.tsx`: chọn icon từ kết quả tìm kiếm rồi lưu, gửi `icon: "logos:java"`; ca lỗi tìm kiếm hiện `iconSearchError`, vẫn lưu được.
- [x] `ArticleCard.test.tsx`, `BlogsPage.test.tsx`, `CoursesPage.test.tsx`: topic có `icon` thì render `TopicIcon` với id đó; topic có `icon: null` thì hiện chữ cái đầu.
- [x] `grep -rn "simple-icons\|topicIcon(\|useBrandIcons" app/src` chỉ còn chuỗi `simple-icons` trong danh sách bộ và trong test. `app/package.json` không còn `simple-icons`.
- [x] Chạy các file test trên cùng `BlogDetailPage.test.tsx`, `CourseOverviewPage.test.tsx`, `HomePage.test.tsx`, `InterviewPages.test.tsx` và `npm run build` trong `app/`: tất cả đạt. Build không còn chunk `simple-icons`; ghi vào log cỡ chunk lớn nhất trước và sau.
- [x] Kiểm bằng mắt `/admin/topics` (khối chọn icon) và `/blogs`, mỗi trang: dark/light × desktop 1280 + mobile 390, một lượt.

## Tự rà soát (Claude)

Sai / Thiếu / Thừa — điểm — bằng chứng — đã sửa gì (thân spec đã sửa theo):

- Thiếu — Ranh giới task: V24 đổi giá trị đã lưu nhưng frontend cũ tra `icons.get(icon)` theo slug trần và ô chọn gửi slug trần (`topicIcons.tsx` `TopicIcon`, `TaxonomyPage.tsx:155`) → deploy riêng Task 1 làm mất icon và chặn lưu — thêm ràng buộc cùng PR/deploy và bẫy ở Task 1.
- Thiếu — Chip lọc khóa học lấy từ `/courses/options` (`PublishedCourseController.java:38` → `PublishedArticleRepository.findCourseTopics`, `PublishedCourseServiceImpl.java:73`), không chỉ options bài viết — thêm vào Phạm vi và Xong khi Task 1.
- Sai — Types: viết "`topic` có `icon`" nhưng `topic` và chip đều dùng `ArticleOption` (`app/src/types/articles.ts:6`, `courseService.ts:149`) — đổi thành thêm trường vào `ArticleOption`.
- Thiếu — Bảng mã lỗi thiếu dòng quyền — thêm (không đổi quyền).
- Thừa — `ArticlePublicationMigrationTest` không bị ảnh hưởng (chỉ là mẫu) — bỏ khỏi danh sách chạy.
- Đã đối chiếu đúng: V23 là migration cuối; CHECK `topics_icon_slug_check` ở `V9__add_topic_icon.sql:4`; 3 chỗ gọi constructor `ArticleTaxonomyResponse` (`PublishedCourseSummaryResponse:39`, `PublishedCourseServiceImpl:100`, `:320` là tag); 6 chỗ gọi `topicIcon(`; route `/admin/topics` (`App.tsx:266`); không có CSP trong `app/nginx.conf`; API search và icon của Iconify trả đúng dạng (curl 2026-12-05).

### Diễn giải chờ chốt

1. **Tải icon từ Iconify API công khai lúc chạy** thay vì đóng gói vào app. Đóng gói 4 bộ sẽ nặng hơn chunk `simple-icons` 5,29 MB hiện tại (gói `logos` giải nén 8,8 MB, `devicon` 5,8 MB). Đổi lại, trang công khai phụ thuộc dịch vụ ngoài: Iconify sập thì hiện chữ cái đầu. Trình duyệt người xem gửi tới Iconify IP và tên icon, không có dữ liệu người dùng. **Khuyến nghị: đồng ý.**
2. **Icon cũ chuyển thành `simple-icons:<slug>`** (giữ hình một màu như cũ); admin tự chọn lại logo màu nếu muốn. **Khuyến nghị: đồng ý** (production mới có vài chủ đề).
3. **Logo nhiều màu không đổi theo dark mode**; logo màu tối thì admin chọn bản một màu. **Khuyến nghị: đồng ý**, không làm nền sáng riêng cho ô icon.

### Đề xuất ngoài spec (không chặn chốt)

- Icon cho thẻ (tag) bằng cùng ô chọn: lợi ích nhỏ (thẻ hiện dạng chữ), công sức vừa (cột + migration + UI). Tách module sau nếu cần.
- Tự host Iconify API hoặc lưu sẵn SVG các icon đang dùng để bỏ phụ thuộc ngoài: lợi ích khi Iconify chậm/sập, công sức vừa. Tách module sau, chỉ khi thấy sự cố thật.

## Quyết định của người dùng

- 2026-12-06: duyệt `topic-icons.wireframe.md`; ô nhỏ không icon hiện 1 chữ cái trong ô tròn 16 px; ảnh bìa trống/hero chi tiết bài viết dùng ô trung tính.
- 2026-12-06: icon cũ `simple-icons:*` hiện đen (Iconify không có màu thương hiệu) → `V25__topic_icon_coloured_logos.sql` đổi 22 id sang `logos:*` có màu (`diagramsdotnet`, `leetcode`… giữ nguyên); ô tìm icon chỉ tìm `logos,devicon,lucide`; backend vẫn nhận `simple-icons:`.
- Lệch khác spec (đã giao): `@Size(max=100)` cùng message cho `icon`; `TopicIconMigrationTest` ở gói `admin`; test mock `@iconify/react` thành `<span data-icon>`; bài liên quan không ảnh bìa dùng ô trung tính + `BookOpen` (có thể chỉ chung thẻ, không dùng logo chủ đề). Chi tiết: [log](topic-icons.log.md).

Chốt theo: người dùng chốt 2026-12-05, đồng ý cả 3 mục “Diễn giải chờ chốt” theo khuyến nghị (Iconify API lúc chạy; icon cũ thành `simple-icons:<slug>`; logo tối chọn bản một màu). Bộ ưu tiên là `logos` (logo chính thức đủ màu). Hai đề xuất ngoài spec không làm.
