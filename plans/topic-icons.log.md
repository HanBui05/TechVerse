# Nhật ký — Icon chủ đề bằng Iconify

Spec: [`topic-icons.md`](topic-icons.md).

## Bắt đầu từ đây (cập nhật 2026-12-06)

- **Task tiếp:** (không có) — module xong, PR Task 1 + 2 đã mở, chờ CI và người dùng merge · Giao diện: Không
- Task 1 đã nhận (2026-12-06); Task 2 đã nhận (2026-12-06); spec đã đồng bộ.
- Nhánh `fix/ai-draft-allow-h4`: đã merge vào `main` (PR #26). Luật heading AI: PR #25 mở; các commit bỏ luật heading (bản nháp + dàn ý + FE h5/h6) nằm trên nhánh, chưa push. Rate limit Groq 8000 TPM: phương án đã trình bày, người dùng tạm bỏ qua (2026-12-06).
- Nhánh `feature/topic-icons` (từ `main`) chưa có thay đổi của PR #20 — rebase nếu PR #20 merge trước.
- Sửa lỗi UI + AI 429 do người dùng giao thẳng (2026-12-06): commit trên nhánh `fix/ui-layout-and-ai-retry` (từ `origin/main`, chưa push), chưa kiểm bằng mắt các trang tác giả/nhắn tin (không đăng nhập được trong phiên).
- PR có thêm commit giao diện chung (theme mặc định light, sidebar/route chuyển động, cache nginx) có sẵn trong working tree, không thuộc spec này; người dùng bảo commit cùng (2026-12-06).
- Lỗi admin cấp MODERATOR cho tác giả (người dùng giao thẳng 2026-12-07): xong, commit trên nhánh `fix/author-cannot-be-moderator` (từ `origin/main`, chưa push). Chiều ngược (MODERATOR/ADMIN nộp đơn/được duyệt làm tác giả) chờ người dùng chốt.

## Quyết định người dùng chưa có trong spec

- (đã đưa vào spec)
- 2026-12-06: bản nháp AI hay bị loại chỉ vì `##` lệch dàn ý trong khi nội dung đúng → nới luật khớp H2; vẫn lỗi (`expected 5, found 7`) → bỏ hẳn luật khớp H2, chỉ ghi log số lượng (tác giả tự sửa bản nháp). Người dùng: "sửa hết lỗi heading, không muốn sửa lần nữa" → không luật heading nào được loại bài/dàn ý; tự chỉnh thay vì loại.
- 2026-12-06: chi trả cho tác giả giữ làm tay (admin chuyển qua VietQR, tự nhập mã sao kê); chưa làm chi hộ payOS hay webhook sao kê (SePay/Casso) (ngoài module).
- 2026-12-06: giữ Groq (không chuyển Gemini: key còn Free tier, gói Google AI Pro không phải API).
- 2026-12-06: AI bị nhà cung cấp rate limit (TPM/TPD) → báo thời gian chờ thay vì "đang bận" (ngoài module).
- 2026-12-06: icon cũ `simple-icons:*` hiện đen (Iconify không có màu thương hiệu; code cũ tô bằng hex của gói) → V25 đổi 21 slug sang `logos:*` có màu (`diagramsdotnet`, `leetcode` giữ nguyên); ô tìm icon bỏ `simple-icons` (chỉ `logos,devicon,lucide`), backend vẫn nhận `simple-icons:`.

## Câu hỏi mở cho người dùng

- (không có — xem "Diễn giải chờ chốt" trong spec)

## Nhật ký phiên
### 2026-12-07 — Tài liệu thuyết trình phần C + lỗi cấp Moderator (ngoài module)
- Viết `docs/thuyet-trinh-han-01-khoa-hoc.md` (chưa track): khóa học, ghi danh, tiến độ, thanh toán payOS, doanh thu và chi trả, bằng lời dễ hiểu, kèm bảng và cột DB.
- Người dùng phát hiện admin vẫn cấp MODERATOR cho tác giả được (sai luật). Nhánh `fix/author-cannot-be-moderator` (từ `origin/main`): `changeRole` cấp MODERATOR cho người có vai trò AUTHOR hoặc hồ sơ tác giả khác `REJECTED` (PENDING/APPROVED/SUSPENDED) → 409 `AUTHOR_CANNOT_BE_MODERATOR`; kiểm sau khi khóa hàng `users` (cùng khóa với duyệt tác giả). Gỡ MODERATOR khỏi tài khoản đã có cả hai vai trò vẫn được.
- FE: hộp chi tiết vô hiệu nút "Cấp quyền kiểm duyệt" với tác giả + dòng giải thích; copy lỗi `AUTHOR_CANNOT_BE_MODERATOR` ở `adminErrors.ts`. `AdminUsersPage.test.tsx` 15/15, `npm run build` đạt.
- Chiều ngược (MODERATOR/ADMIN nộp đơn hoặc được duyệt làm tác giả) chưa có luật trong spec/code → chưa đổi, chờ người dùng chốt.
- BE: `AdminUserIntegrationTest.authorsCannot*` đỏ đúng lý do (200 thay vì 409) trên service cũ; sau sửa cả lớp 35/35 đạt. Chưa kiểm bằng mắt trên app.
### 2026-12-06 — Nhắn tin realtime: log Railway (ngoài module)
- Railway 1 replica (cùng `host/pid`), socket hay đóng `1011` (lỗi đường truyền, không phải "closed on push"); gửi tin **không có dòng "Messaging event" nào** → bước đẩy sự kiện không chạy hoặc bị treo.
- Giả thuyết: sender dùng virtual thread (Java 21), ghi WebSocket chặn trong `synchronized` của Tomcat ghim carrier; container ít CPU → treo mọi sự kiện. Đổi sang cached pool luồng thường; thêm log ở `push` và `handleTransportError`.
- Kiểm: `MessageSocketIntegrationTest` 5/5 + `ConversationIntegrationTest` 4/4 đạt. Chưa xác nhận trên Railway (không tái hiện được ở local).
- PR #33 conflict ở file log này (2 mục cùng chèn đầu "Nhật ký phiên") → merge `main` vào nhánh, giữ cả hai mục.
### 2026-12-06 — Tìm khi gõ ở Bài tập, Khóa học, Bài viết (ngoài module, người dùng giao thẳng)
- `/practice`, `/courses`, `/blogs` chỉ tìm khi Enter → thêm tìm sau 250 ms như `/interview` (replace URL; Enter vẫn commit ngay, push history). Người dùng: "đổi luôn cả hai" (Khóa học, Bài viết).
- Test `PracticeListPage`, `CoursesPage`, `BlogsPage` 26/26, `npm run build` đạt. Chưa kiểm bằng mắt.
### 2026-12-06 — Nhắn tin không realtime trên VPS (ngoài module, người dùng giao thẳng)
- Local: tin đến ngay qua `/ws/messaging` (script + trình duyệt). VPS: socket `101` mở cho cả 2 bên nhưng gửi tin không có frame nào; lần trước socket người nhận bị đóng lúc có tin. Nghi nhiều tiến trình server (danh sách socket nằm trong bộ nhớ, `shortcut:` sẵn có) hoặc server đóng socket khi push.
- Thêm log INFO/WARN ở `MessageSocketHandler` (mở/đóng socket, push tới bao nhiêu socket, lý do đóng, từ chối handshake) kèm `host/pid`; không ghi ticket/nội dung. `MessageSocketIntegrationTest` 5/5 đạt.
- Chờ: người dùng deploy, gửi thử 1 tin, gửi `docker logs` dòng `Messaging`. Diễn đàn không có realtime (thiết kế); muốn có thì cần spec.
### 2026-12-06 — Mã đơn payOS, Khóa học của tôi, tài khoản nhận tiền (ngoài module, người dùng giao thẳng)
- Mã đơn trùng trên payOS: `order_code` là sequence 1,2,… nên DB khác/reset (vd. VPS và máy local dùng chung khóa payOS) lặp số payOS đã có → "lookup returned another order or amount", không có QR, đơn PENDING vẫn đếm ngược. Sửa `insertOrder`: số = epoch giây × 100 + seq mod 100 (vẫn `TV` + 12 số, không cần migration). Đơn PENDING lỗi trên VPS tự hết hạn sau 15 phút.
- `/me/courses` lọc cứng `source = FREE` (từ spec course-free) → bỏ lọc, gồm cả PURCHASE/ADMIN_GRANT.
- Hoa hồng: đã đúng — mỗi `order_item` chụp `commission_policy_id`/`rate`/tiền lúc tạo đơn, trigger cấm sửa; đổi % chỉ áp đơn mới (test `adminChangesTheRateAtOnceKeepingHistoryAndOldSnapshots`). Không sửa.
- Trang doanh thu tác giả: thẻ tài khoản nhận tiền hiện trên mọi tab (trước chỉ tab Chi trả), số TK che `•••• 1234` + nút mắt. Không viết wireframe (đổi nhỏ, diễn giải của Claude).
- Sửa tài khoản nhận tiền: đã có sẵn (nút "Sửa" mở form điền sẵn, `PUT /author/payout-account` thay tài khoản) → chỉ thêm test FE cho luồng sửa.
- Test: FE `AuthorRevenue.test.tsx` 13/13, `npm run build` đạt; BE 6 lớp (Order, PaymentConfirmation, Payos, CoursePaymentMigration, CourseLearning, CourseStudents) 64/64 đạt. Chưa kiểm bằng mắt, chưa thử payOS thật.
### 2026-12-06 — Nút Làm mới / Về danh sách (ngoài module, người dùng giao thẳng)
- Rà: nút Làm mới moderator/admin sẵn có đều gọi lại API (không giả). Thiếu ở 5 trang tác giả (bài viết, khóa học, bài tập, phỏng vấn, doanh thu) + admin chủ đề/thẻ, chi trả, doanh thu → thêm `components/RefreshButton.tsx` (tải lại danh sách + số đếm).
- 4 trang chi tiết moderator (bài viết, khóa học, bài tập, câu hỏi) thêm `components/BackLink.tsx` "Về danh sách". Admin không có trang con nên không cần nút quay lại; Hoa hồng (một giá trị, tự tải lại sau khi lưu) không thêm Làm mới.
- Test: 12 file liên quan 114/114 + `AdminPayouts` 16/16 đạt, `npm run build` đạt. Chưa kiểm bằng mắt.
### 2026-12-06 — Dữ liệu mẫu 2 khóa học trả phí (ngoài module)
- `docs/du-lieu-mau-khoa-hoc-tra-phi.md`: khóa JWT/Spring Security (349.000đ, 2 chương, 6 bài) + khóa PostgreSQL EXPLAIN/index (299.000đ, 2 chương, 5 bài), để người dùng nhập tay. Bài đầu mỗi khóa là học thử.
- Video: 3 video YouTube ~2 phút (Fireship), đã kiểm còn tồn tại qua oEmbed. Không ảnh trong nội dung (SUBMIT đòi ảnh tải qua hệ thống).
- Kiểm tĩnh bằng script: tiêu đề ≤255, tóm tắt ≤500, Markdown không HTML/link ngoài. Chưa nhập thử qua form. Chưa commit.
### 2026-12-06 — Dữ liệu mẫu câu hỏi phỏng vấn (ngoài module)
- Người dùng: không chèn DB, chỉ viết ra để tự nhập tay. → `docs/du-lieu-mau-cau-hoi-phong-van.md`: 41 câu (12 dễ / 19 vừa / 10 khó) trên 24 chủ đề hiện có + 2 mẫu "Tạo câu hỏi bằng AI" (Yêu cầu, Tài liệu nguồn). Độ dài đã kiểm khớp giới hạn form.
- Bản seed SQL đã chạy thử trên DB local rồi gỡ (`DELETE 41`, DB về 9 câu đã xuất bản như cũ); đã xóa script. Chưa chạy luật Markdown của server (chưa nhập qua form). Chưa commit.
### 2026-12-06 — Đo lại techverse.fun sau deploy PR #29 (ngoài module)
- Ảnh bìa trên bản deploy: 21–26 KB (`w_640`), không còn ảnh >1400px. Chuyển mục menu (khách): Khóa học 0,86 s, Luyện tập 0,64 s, Ôn phỏng vấn 0,60 s, Hỏi đáp 0,73 s, Trang chủ 0,46 s; Bài viết cần đăng nhập (`AuthRoute`, cố ý) nên chưa đo.
- Phần còn chậm là API: mỗi lần gọi ~300–460 ms dù edge Railway ở `hkg1` (TCP ~37 ms) → backend/DB đặt xa edge hoặc xử lý chậm; mở lại tab: nội dung hiện ~1,1 s.
- Trang chủ tải sẵn 24 chunk (kể cả `AdminPagination`, `aiAssistService`, `articleI18n`) do `ArticleCard` import tĩnh `AuthorBlogsPage`; 257 KB gzip, ảnh hưởng nhỏ. Chưa sửa.
### 2026-12-06 — Đo tốc độ techverse.fun (ngoài module, chưa sửa)
- Trang chủ: ảnh bìa khóa học là PNG gốc 2752×1536, ~3,7 MB/tấm, tải từ Cloudinary không kèm biến đổi, trong khi chỉ hiện ~260×160. Logo đã có `f_auto,q_auto,w_128` (5 KB) → đây là nguyên nhân chính.
- JS: 24 chunk/257 KB gzip, `immutable` 1 năm, HTML `no-cache` (đúng); mỗi request ~240 ms TTFB (Railway xa VN). API ~730 ms/lần.
- Đã sửa (người dùng đồng ý, giữ nguyên kích thước khung): `cloudImage(url, w)` trong `lib/utils.ts` chèn `f_auto,q_auto,w_<w>` vào URL upload chưa biến đổi; dùng ở 14 chỗ hiển thị (thẻ 640, chi tiết/Markdown 1280, ảnh nhỏ danh sách 160). URL lưu và kiểm `allowed`/`isManagedImage` giữ bản gốc. Thử thật ảnh bìa: 3.670 KB → 17 KB (w_640) / 45 KB (w_1280).
- Kiểm: vitest 14 file 144/144 (lần đầu 1 ca upload ArticleEditorPage quá giờ khi chạy song song, chạy lại đạt); `npm run build` đạt. Chưa xem trên bản deploy (cần build lại).
- Đã push `fix/kpi-numbers-and-chat-scroll`, mở PR #29 (ảnh Cloudinary + 2 sửa soạn bài học), chờ CI và người dùng merge.
### 2026-12-06 — Soạn bài học: 2 cột bằng nhau + hộp thoại AI hở đáy (ngoài module)
- `LessonPanel`: khung xem trước ở chế độ chia đôi bỏ `max-h` cố định, dùng `lg:h-0 lg:min-h-full` → cao đúng bằng cột soạn, nội dung dài thì cuộn trong khung.
- `CourseAiSheet`: `scrollIntoView` cuộn luôn cả `DialogContent` (overflow-hidden) → đẩy tiêu đề lên, hở trắng dưới chân. Đổi sang `scrollTo` trên vùng thân hộp thoại (`relative`, `min-h-0`).
- Kiểm: vitest `CourseAiSheet`, `CourseEditorPage` 34/34; `npm run build` đạt. Chưa kiểm bằng mắt.
### 2026-12-06 — Số tiền không xuống dòng + trang nhắn tin (ngoài module)
- Ô KPI doanh thu tác giả/admin (và 3 ô sổ chi trả admin): icon đặt góc, số chiếm cả chiều rộng ô, `kpiNumber` (`lib/utils.ts`: `whitespace-nowrap` + cỡ chữ theo `@container`, `clamp(0.875rem,12cqi,1.5rem)`). Bảng doanh thu dashboard admin và số trong `PageHero` thêm `whitespace-nowrap`.
- Nhắn tin (người dùng báo bản deploy vẫn lỗi): chạy code nhánh (Vite 3005, chuyển tiếp CORS trong Playwright), hội thoại thật 3 tin: desktop 1400×420 và điện thoại 390×700 trang cao đúng màn hình, lăn chuột không trượt → bản deploy chưa build lại sau merge PR #27. Thêm `overscroll-contain` cho 2 vùng cuộn (không lan ra trang). Messages 15/15, build đạt.
- Bài tập: không đổi loại (trắc nghiệm/flashcard) sau khi tạo là luật spec `exercise-practice.md` (PATCH cấm `type`); người dùng đã hiểu và giữ nguyên khóa loại (2026-12-06).
- Nhắn tin cuộn cả trang: cổng 3000 (bản build docker) còn `md:h-dvh`; code nhánh `fix/ui-layout-and-ai-retry` đã sửa (đo: trang cao đúng 600/600 khi bỏ lớp đó). Cần build lại frontend.
- Kiểm: vitest 6 nhóm (Revenue tác giả/admin, AdminDashboard, layout, lib, Messages) 81/81; `npm run build` đạt; đo bằng Playwright trên trang tĩnh dùng CSS build: 4 ô 98–258px đều một dòng. Chưa xem trang doanh thu thật (tài khoản thử chỉ là learner `layout.check@techverse.test`, tạo trong phiên).
### 2026-12-06 — Báo thời gian chờ khi AI bị rate limit (ngoài module)
- Backend: `AiProviderExceptionMapper` đọc `retry-after` (làm tròn lên giây, bỏ ≤0/≥1 ngày/không phải số) cho `AI_PROVIDER_RATE_LIMITED` → `CustomException.retryAfterSeconds` → `ErrorResponse.retryAfterSeconds` và SSE `Error.retryAfterSeconds` (bản nháp, gia sư, dàn ý, bài tập, phỏng vấn). Lệch khác spec `ai-assist.md`: thêm trường.
- FE: `ApiError.retryAfterSeconds`; `providerWaitText` (≤60 giây = giới hạn mỗi phút, lâu hơn = hạn mức trong ngày) dùng trong `aiErrorText`, `tutorError`, `interviewErrorText`, `learnerInterviewErrorText`; 3 trang stream truyền cả event lỗi thay vì `code`.
- Kiểm: backend AI + `ExerciseAiServiceTest` + `InterviewAiServiceTest` 194, sau khi xóa ca maxTokens: 193/193 xanh; vitest 8 file 193/194 (đỏ `CourseLessonPage` có sẵn); ca mới đỏ rồi xanh; `npm run build` đạt. Chưa kiểm bằng mắt.
### 2026-12-06 — Sửa lỗi UI chung + AI 429 (ngoài module)
- Topbar dùng chung đã sticky trên desktop → header sticky của 6 trang soạn/duyệt (`md:top-0`) trượt dưới topbar: bỏ `md:top-0`, cột sticky bên cạnh +64px (`top-28→44`, `top-24→40`). Nhắn tin: bỏ `md:h-dvh` (tràn 64px), bong bóng `[overflow-wrap:anywhere]`.
- Form AI bài học: mọi bài mới của một chương dùng chung khóa `new:<chương>` → xóa khóa sau khi tạo bài. Bấm Tạo dàn ý/Viết: dialog bài học, trang AI bài viết (thu gọn khung ý tưởng làm trang ngắn lại) và gợi ý bài tập tự cuộn tới phần vừa hiện.
- `BackToTopButton` thêm nút xuống cuối (`downLabel`, `scrollLabels`), gắn vào 4 trang soạn + 4 trang đọc/duyệt. Trang chủ: khung chờ thay vì nháy thẻ lối tắt trước khóa học. Ảnh `ArticleCard` mờ dần 500ms; stagger danh sách 400→560ms.
- AI 429 (Groq 8000 TPM): `spring.ai.openai.max-retries` mặc định 0→1 (SDK chờ `retry-after`); lệch khác spec `ai-assist.md` (trước: không retry).
- Cảnh báo log `Both maxTokens and maxCompletionTokens` do `.maxTokens(null)` trong `AiPromptFactory.options` (Spring AI 2.0.2 cảnh báo khi default đã có `max-completion-tokens`); request vẫn đúng cap. Người dùng bảo hoàn tác bản sửa bỏ `.maxTokens(null)` → giữ nguyên; người dùng bảo xóa ca test `optionsFromDefaultsWithACompletionCapDoNotWarnAboutMaxTokens` (2026-12-06); cảnh báo log còn, vô hại.
- Kiểm: vitest 16 file liên quan 170/171 (đỏ `CourseLessonPage` “keeps the AI tutor conversation…” có sẵn, vẫn đỏ khi bỏ thay đổi); ca mới `CourseEditorPage` + `HomePage` đỏ rồi xanh (ca nút xuống cuối viết sau code); `npm run build` đạt; `AiOutlineServiceTest` xanh (ca retry đỏ rồi xanh). Trình duyệt (Vite tạm 3005 + backend docker): trang chủ đạt; còn lại chưa kiểm vì không đăng nhập được.
### 2026-12-06 — Bỏ mọi lỗi heading của AI (ngoài module)
- Lệch khác spec (`ai-assist.md`): `validateDraft` không còn loại H1/H5/H6 hay `###`/`####` trước `##` (FE: `#`→h2 sẵn có, thêm `#####`/`######`→h4 trong `MarkdownContent`). Dàn ý: `AiOutlineService.tidySections` bỏ tiền tố `#`, bọc thẻ, cắt 120 ký tự, bỏ heading < 5 ký tự và trùng, giữ tối đa 8 mục × 4 mục con thay vì gửi repair; dưới 3 mục vẫn lỗi.
- TDD: `anyHeadingLevelOrPlacementIsAccepted`, `messyHeadingsAreTidiedInsteadOfRepaired` đỏ rồi xanh; ca stream đổi sang fence sai. `ai.*` 152 xanh; `MarkdownContent.test.tsx` 7 xanh (ca h5/h6 không chạy đỏ trước); `npm run build` đạt.
### 2026-12-06 — Vẫn lỗi `##` sau khi nới: bỏ hẳn luật khớp H2 (ngoài module)
- Log production: `expected 5, found 7` (model vừa thêm mục vừa đổi chữ heading dàn ý).
- Lệch khác spec (`ai-assist.md`): `validateDraft` không còn loại bài vì danh sách `##` khác dàn ý; chỉ `log.info` số lượng khi khác. Xóa `coversOutline`/`normalize`/`plainText`. Vẫn kiểm cấp heading, `###`/`####` sau `##`, HTML, ảnh, link, fence.
- TDD: `h2sThatDifferFromTheOutlineAreAccepted` đỏ rồi xanh; ca stream `invalidFinalMarkdown…` đổi sang `#####`. `ai.*` 152 ca xanh.
### 2026-12-06 — Bản nháp AI bị loại vì `##` lệch dàn ý: nới luật (ngoài module)
- Log production: `## headings must match the outline in count and order` sau 7 giây (model viết đủ, chỉ heading lệch).
- Lệch khác spec (`ai-assist.md`: H2 khớp dàn ý cả số lượng và thứ tự): `validateDraft` nay đạt khi mọi H2 dàn ý xuất hiện đúng thứ tự (so `normalize` bằng nhau hoặc chứa nhau, cho phép thêm `##`), hoặc cùng số lượng và không mục nào nằm ở chỗ của mục dàn ý khác (đổi chữ). Lỗi ghi `expected N, found M`. Prompt bảo chép nguyên văn heading, mở bài là đoạn văn.
- TDD: `extraOrRewordedH2s…` + `missingOrReorderedOutlineH2…` đỏ rồi xanh; `AiGeneratedContentValidatorTest` 19 + `AiPromptFactoryTest` 10 xanh. Hai ca của `AiDraftStreamServiceTest` (`invalidFinalMarkdown…`) đổi sang bỏ một `##` (đổi chữ nay hợp lệ); `ai.*` 154 ca xanh. Chưa thử model thật.
### 2026-12-06 — Chạy thử AI với Groq thật (ngoài module)
- File test tạm `server/src/test/java/.../ai/LiveModel.java`, `ai/LiveArticleAiTest.java`, `exercise/LiveExerciseAiTest.java`, `interview/LiveInterviewAiTest.java` (bỏ qua khi thiếu `AI_API_KEY`): đã xóa, không commit. Kết quả ghi ở `server/build/live/`.
- Lượt 1: dàn ý luôn `AI_OUTPUT_INVALID` khi tiêu đề người dùng có `List<T>` (model chép nguyên title, `plain()` coi `<T>` là HTML, sửa lại vẫn thế; lưu bài không chặn, FE hiện title/summary dạng chữ). Groq key là gói free 8000 TPM → 18/24 ca 429. Lượt 2 có giãn cách đang chạy.
- Đã sửa (chưa commit): `validateOutline` không kiểm raw HTML cho `title`/`summary` (vẫn cấm ảnh; heading vẫn kiểm đủ); `OUTLINE_SYSTEM` bảo giữ nguyên `<>` ở title/summary, backtick chỉ trong heading. Lệch khác spec (`ai-assist.md` dòng title/summary “không raw HTML”). TDD `titleAndSummaryArePlainTextSoAngleBracketsPass` đỏ → xanh; `ai.*` xanh.
- Lượt 2 (giãn cách): model **luôn** viết `<div>`/`List<T>` trần (prompt không đủ, sửa lại còn ra `<code>`): bài tập giữ 0–2/5 câu, phỏng vấn generics 2/5, dàn ý có heading `List<T>` hỏng; bản nháp Docker hỏng vì fence ```` ``` ```` không ngôn ngữ (file `.env`). Feedback phỏng vấn 6/6 đạt (cả trả lời dài, injection).
- Đã sửa (chưa commit): `ArticleContentService.codeSpanTags` bọc cụm giống thẻ ngoài code vào backtick (và `<code>x</code>` → `` `x` ``), gọi trong `aiUsable` bài tập (content/explanation/front/back; options không đổi), `aiUsable` phỏng vấn (question/answer/hint), heading/subsection dàn ý trước khi kiểm; kết quả vẫn qua `validateContent`. `validateDraft` cho fence không ngôn ngữ (nhãn sai vẫn loại; FE hiện nhãn rỗng). Lệch khác spec: `ai-assist.md` “code fence có info string” và bài thảo `<script>` nay giữ dưới dạng code thay vì loại. 220 test (`ai.*`, `ArticleContentServiceTest`, `*ExerciseAi*`, `*InterviewAi*`, `ExerciseLifecycleTest`) xanh.
- Rate limit 8000 TPM: đề xuất retry 429 theo `retry-after` / nâng gói Groq; người dùng bảo bỏ qua, commit + PR. Chưa chạy lại model thật sau khi sửa.


### 2026-12-06 — Bản nháp AI vẫn lỗi vì H4: cho phép H4 (ngoài module)
- Log production sau #23: `invalid output: [only ## and ### headings are allowed (found H4), …]` — model vẫn chèn `####` dù prompt cấm, nên prompt một mình không đủ.
- Lệch khác spec (`ai-assist.md`: “không dùng heading sâu hơn H3”): `validateDraft` nay cho phép `####` sau một `##` (vẫn cấm `#`, `#####`+). Lý do: `MarkdownContent` đã render `h4`. Prompt đổi thành “chỉ dùng #### khi thật cần”. Spec chưa sửa, đồng bộ cuối module.
- TDD: `onlyH2ToH4AreAllowedAndH3H4NeedAPrecedingH2` đỏ (`found H4`) rồi xanh; cả package `ai` xanh. Nhánh `fix/ai-draft-allow-h4` từ `main` (PR #22, #23 đã merge).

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
