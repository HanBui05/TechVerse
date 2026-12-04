# Redesign giao diện toàn hệ thống (`ui-redesign`)

Trạng thái: **Đã chốt (2026-12-04)** — đang triển khai từ Task 0.

**Mục tiêu:** Sửa toàn bộ lỗi hiển thị thực tế và thiết kế lại UI frontend (`app/`) theo ngữ pháp sạch, sắc nét, đồng nhất của `javabuilder.online` — bỏ hẳn cảm giác "web bị AI tạo". Giữ nguyên 100% API backend, quyền truy cập và nghiệp vụ hiện có.
**Làn:** Đầy đủ (chia 6 giai đoạn độc lập, có Task 0 làm cổng chốt gu trực tiếp trên trình duyệt).

> **Nguồn đối chiếu trực tiếp (2026-12-04):** Đã mở và đo thực tế bằng Chrome DevTools trên cả **`https://www.javabuilder.online`** (Home, Blogs, Blog Detail, Courses, Challenges, Interview, Exercises, Q&A — cả Light & Dark) lẫn **`http://localhost:3000`** của TechVerse (Home, Blogs, Courses, Course Detail, Lesson Reader, Practice, Interview, Forum, Login, Settings — cả Dark & Light).

---

## 1. Vì sao `javabuilder.online` nhìn sạch & "thật" hơn TechVerse

So sánh trực tiếp qua Chrome cho thấy `javabuilder.online` đẹp không nhờ hiệu ứng màu mè, mà nhờ **4 kỷ luật nhất quán**:

1. **Phân tầng bề mặt rõ ràng, Light-first + Slate Dark cân bằng:**
   - Light: nền `#f8fafc`, card/sidebar/topbar trắng tinh `#ffffff`, viền `#e2e8f0`, bóng siêu mảnh.
   - Dark: nền Slate `#0f172a`, card/sidebar/topbar `#1e293b`, viền `#334155` — bề mặt nổi rõ, không đen bệt.
2. **Kỷ luật 1 màu nhấn duy nhất:** 1 màu thương hiệu (họ dùng cam `#ea580c`/`#f97316`) gánh toàn bộ điểm chú ý (vạch active bên trái sidebar, thanh dọc cạnh H2 trang chủ, nút chính, tiêu đề hover, số đếm, pill đang chọn). **Toàn bộ hashtag, tag phụ, chip cấp độ đều để màu xám Slate trung tính (`#f1f5f9` / `#334155`)** — không loạn màu.
3. **Khung ứng dụng 2 phần gọn gàng:** Sidebar trái `256px` (mục đang chọn có **vạch dọc 4px bên trái** + nền nhấn nhạt + chữ màu nhấn) **kèm Topbar cố định `64px`** (`bg-surface/95 backdrop-blur-md`) chứa nút đổi sáng/tối 1 chạm, đổi ngôn ngữ, và menu tài khoản.
4. **Một ngữ pháp trang xuyên suốt & nội dung thật trên Home:** Trang nào cũng đi theo 1 nhịp (khối đầu trên nền surface → vạch phân cách rõ → nền canvas → 1 Filter Card gọn → lưới card bo `rounded-2xl` ảnh sạch, tối đa 1 badge nổi). Trang chủ đổ **nội dung thật** (khóa học, bài viết, thử thách) thay vì hộp mockup giả.

---

## 2. 10 lỗi cụ thể đang thấy trên TechVerse (`localhost:3000`) & cách sửa

| # | Màn hình / file | Lỗi nhìn thấy thực tế | Cách khắc phục |
|---|---|---|---|
| **1** | `/courses` ([`courseParts.tsx`](../app/src/pages/Courses/courseParts.tsx)) | **Đè chữ trên ảnh bìa (cả Dark/Light):** badge độ khó `absolute top-3 left-3` (`Cơ bản`, `Trung cấp`) đè trực tiếp lên nhãn `Khóa học · ...` vẽ sẵn trên ảnh bìa SVG. | Bỏ badge phủ đè trên góc ảnh; đưa badge độ khó xuống hàng meta đầu thân card (giống chuẩn editorial). |
| **2** | `/blogs` ([`BlogsPage.tsx`](../app/src/pages/Blogs/BlogsPage.tsx)) | **Bộ lọc vỡ mật độ:** 22 pill chủ đề với 8 màu neon/pastel tràn thành **3 hàng dài**, chiếm gần nửa màn hình trước khi thấy bài đầu tiên. | Đổi lọc chủ đề sang `NativeSelect` (hoặc tối đa 1 hàng chip ngắn trung tính, chọn mới lên màu nhấn). |
| **3** | `/blogs`, `/courses` ([`ArticleCard.tsx`](../app/src/components/articles/ArticleCard.tsx), [`courseParts.tsx`](../app/src/pages/Courses/courseParts.tsx)) | **Rừng tag cầu vồng & trùng nhãn:** mỗi card mang 5–6 pill khác màu + lặp chủ đề với tag (`{} React` + `# React`, `{} Spring Boot` + `# Spring Boot`), avatar vòng sáng neon + nhãn in hoa `TÁC GIẢ` thừa. | Mọi tag phụ về xám Slate trung tính (`bg-muted text-muted-foreground`), lọc bỏ tag trùng tên chủ đề, giữ tối đa 1 nhãn danh mục/cấp độ màu dịu, bỏ chữ `TÁC GIẢ` và vòng sáng avatar. |
| **4** | Toàn web ([`tokens.css`](../app/src/styles/tokens.css), [`card.tsx`](../app/src/components/ui/card.tsx), [`button.tsx`](../app/src/components/ui/button.tsx)) | **Light mode bị ngược tầng, Dark đen bệt & bóng nhựa kiểu AI:** Light dùng nền `#ffffff` + card xám `#f9fafb` (card chìm); mục active sidebar `#f3f4f6` trên `#f9fafb` gần như tàng hình; Dark dùng `#090d16`/`#111827` tối bệt + gradient kính + nút bóng xanh neon. | Áp đúng công thức bề mặt `javabuilder.online`: Light `#f8fafc` bg + `#ffffff` card/sidebar/topbar; Dark `#0f172a` bg + `#1e293b` card/sidebar/topbar; bỏ toàn bộ gradient/bevel/glow nhựa trên `Card`/`Button`. |
| **5** | Shell ([`App.tsx`](../app/src/App.tsx), [`Sidebar.tsx`](../app/src/components/layout/Sidebar.tsx), [`CourseFrame.tsx`](../app/src/pages/Courses/CourseFrame.tsx)) | **Thiếu Topbar, đổi theme mất 3 bước & nhảy trang:** bấm icon mặt trăng bị điều hướng sang `/settings/theme` mất ngữ cảnh đang đọc; nút `Đăng nhập` kéo full-width dính sát đáy sidebar; active sidebar không có vạch chỉ báo. | Thêm **Topbar cố định 64px** (đổi Dark/Light 1 chạm, đổi VI/EN 1 chạm, nút Đăng nhập/Đăng ký hoặc menu tài khoản); thêm **vạch dọc 4px bên trái** + nền nhấn nhạt cho active item trên Sidebar; giữ route `/settings/*`. |
| **6** | `/` ([`HomePage.tsx`](../app/src/pages/Home/HomePage.tsx)) | **Đậm chất "AI template":** pill `✦ Welcome`, 5 chip cầu vồng trang trí không bấm được, **0 nội dung thật**, 3 thẻ chứa mockup giả (`Spring Security & JWT 75%`, `@Transactional(readOnly = true)`, `100%`). | Xóa toàn bộ `✦`, chip trang trí và 3 hộp mockup giả; dựng trang chủ theo hướng người dùng chọn (đổ khóa học/bài viết/chủ đề phỏng vấn thật từ API công khai đã có, hoặc khối điều hướng sạch không mockup). |
| **7** | `/courses/:id` ([`CourseOverviewPage.tsx`](../app/src/pages/Courses/CourseOverviewPage.tsx)) & ảnh bìa SVG | **9 pill màu chồng 2 hàng TRÊN cả H1** đẩy tiêu đề tụt xuống; ảnh bìa SVG khổng lồ ngay dưới Header Card lặp lại đúng tiêu đề đó; ảnh bìa SVG seed nền đen cứng bị cắt góc và chọi mạnh ở Light mode. | Sắp lại thứ tự: 1 dòng eyebrow (chủ đề + cấp độ) → **H1** → mô tả → meta trung tính & tag; gộp ảnh bìa vào bố cục 2 cột gọn trên khối đầu (không lặp card riêng); làm phẳng cover fallback. *(Ghi chú dữ liệu: ảnh SVG seed nền đen hiện lưu ở dữ liệu DB/Cloudinary — nên thay ảnh sạch sau, không sửa trong `server/`.)* |
| **8** | Bài học & đọc bài ([`CourseLessonPage.tsx`](../app/src/pages/Courses/CourseLessonPage.tsx), [`MarkdownContent.tsx`](../app/src/components/MarkdownContent.tsx)) | Nút `Đăng nhập để hỏi AI` rớt xuống dòng trống dở dang dưới tiêu đề; khối code `BASH` bị thưa dòng (`leading-[1.85]`); inline code tô cyan chói. | Căn header bài học 2 bên (`justify-between items-start gap-4`); đổi inline code sang nền trung tính sạch; chỉnh code block `text-[13px] leading-[1.5] p-4` gọn gàng. |
| **9** | `/interview` ([`InterviewTopicsPage.tsx`](../app/src/pages/Interview/InterviewTopicsPage.tsx), [`topicIcons.tsx`](../app/src/pages/Admin/topicIcons.tsx)) | **Logo PostgreSQL gần như tàng hình ở Dark mode** (màu `#336791` luminance ~0.12 lọt qua ngưỡng `< 0.05` của `iconFill`); **`Java Core` hiện nhầm chim cánh cụt Linux**; hero bị đóng hộp box-trong-box + `blur-3xl` + `<Sparkles>`. | Nâng độ tương phản ô `TopicIcon` trong Dark mode (tăng ngưỡng luminance hoặc dùng nền ô icon trung tính sáng rõ); mở hero tràn nền surface sạch không `blur-3xl`/`Sparkles`, chip cấp độ trung tính. *(Ghi chú dữ liệu: sửa icon `Java Core` từ `linux` sang `openjdk` ngay ở `/admin/topics` trong DB.)* |
| **10** | Toàn app (`Practice`, `Forum`, `BlogDetail`, `Author`, `Admin`, `Moderator`) | **Lệch chuẩn giữa các trang + 8 đốm `blur-3xl`:** `Practice` đặt select trước ô tìm; `Forum` hẹp hơn hẳn và có form nhãn in hoa + nút submit riêng; `BlogDetail` có thanh progress cầu vồng + `<Sparkles>` ở Tóm tắt + banner 3 màu; `BlogsPage` có `animationDelay` trượt từng thẻ; `ExerciseEditorPage` có `animate-ping`. | Gỡ toàn bộ 8 đốm `blur-3xl`, gradient trang trí, hover nảy lò xo, staggered animation; thống nhất 1 `PageHeader`, 1 `FilterBar`, 1 chuẩn chiều rộng (`max-w-7xl` cho danh sách/dashboard), chỉ giữ `<Sparkles>` cho 4 tính năng AI thật. |

---

## 3. Hệ màu đề xuất theo đúng bề mặt `javabuilder.online` (đã kiểm WCAG AA ≥ 4.5:1)

Bề mặt áp đúng cấu trúc của `javabuilder.online` (Slate Light `#f8fafc`/`#ffffff` và Slate Dark `#0f172a`/`#1e293b`), đã đo tương phản bằng script cho mọi cặp trong `tokens.test.ts`:

| Token | Light mới | Dark mới | Tương phản đo được (Light / Dark) |
|---|---|---|---|
| `--background` | `#f8fafc` | `#0f172a` | nền canvas chuẩn `javabuilder.online` |
| `--card` / `--popover` / `--sidebar` | `#ffffff` | `#1e293b` | `--fg` trên card: **17.85:1 / 13.98:1** |
| `--secondary` / `--muted` | `#f1f5f9` / `#f1f5f9` | `#334155` / `#263348` | `--fg`/`sec`: **16.30 / 9.90** · `--mfg`/`muted`: **6.92 / 4.97** |
| `--foreground` / `--muted-foreground` | `#0f172a` / `#475569` | `#f8fafc` / `#94a3b8` | `--fg`/`bg`: **17.06 / 17.06** · `--mfg`/`bg`: **7.24 / 6.96** · `--mfg`/`card`: **7.58 / 5.71** |
| `--border` / `--input` | `#e2e8f0` / `#e2e8f0` | `#334155` / `#334155` | viền Slate sắc nét |
| `--destructive` / `-fg` | `#b91c1c` / `#ffffff` | `#b91c1c` / `#ffffff` | **6.47:1 / 6.47:1** |
| **Màu nhấn A — Giữ xanh TechVerse (khuyến nghị)** | `--primary`/`--accent-text`/`--ring`: `#0056d2` | `--primary`: `#0056d2`, `--accent-text`/`--ring`: `#60a5fa` | nút trắng: **6.44** · accent trên bg/card: **6.15–6.44 (L) / 5.75–7.02 (D)** |
| **Màu nhấn B — Cam ấm kiểu `javabuilder.online`** | `--primary`/`--accent-text`/`--ring`: `#c2410c` *(bản AA của `#ea580c`)* | `--primary`: `#c2410c`, `--accent-text`/`--ring`: `#fb923c` | nút trắng: **5.18** · accent trên bg/card: **4.95–5.18 (L) / 6.46–7.89 (D)** |
| 8 Badge tones (`--tone-slate-bg: #33415580` dark) | tệ nhất trên `bg/card/sec` | tệ nhất trên `bg/card/sec` | Light: **4.79–9.45:1** · Dark: **5.80–7.23:1** |

*(Lưu ý kỹ thuật: màu `#ea580c` nguyên bản của `javabuilder.online` chỉ đạt 3.56:1 với chữ trắng, không qua `tokens.test.ts` ≥ 4.5:1; nếu chọn tông cam thì dùng `#c2410c` đạt 5.18:1.)*

---

## Đường dẫn thuộc module

- `docs/design/UI_GUIDE.md`
- `app/src/styles/tokens.css`, `app/src/styles/tokens.test.ts`, `app/src/styles.css`
- `app/src/components/ui/button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `native-select.tsx`, `sidebar.tsx`
- `app/src/components/layout/**` (gồm `PageChrome.tsx` và `Topbar.tsx` mới), `app/src/components/brand/Brand.tsx`, `app/src/components/auth/**`, `app/src/components/articles/**`
- `app/src/components/MarkdownContent.tsx`, `EmptyState.tsx`, `Pagination.tsx`, `UserAvatar.tsx`, `DashboardCharts.tsx`
- `app/src/App.tsx`, `app/src/pages/**` (chia theo từng Task)

## Ngoài phạm vi

- Không sửa `server/` (API, DTO, DB, migration, phân quyền); không thêm thư viện mới vào `app/package.json`.
- Không thay ảnh bìa SVG đã lưu trong DB/Cloudinary và dữ liệu `topics.icon` của `Java Core` (cập nhật trực tiếp qua trang Admin sau).
- Không đổi route, hợp đồng API, cờ quyền `viewer.*`/`roles`, hay thêm toast (`sonner`).

## Ràng buộc

- Được đổi API: **Không**. Được đổi DB: **Không**. Giữ nguyên hành vi hiện tại: **Có** (trừ `HomePage` nếu chọn đổ dữ liệu công khai thật).
- Giữ WCAG AA ≥ 4.5:1 (`tokens.test.ts`), vùng chạm ≥ 44px (`pointer-coarse`), focus ring, không cuộn ngang ở 390px, hỗ trợ cả Light và Dark.

---

## Task 0 — Cổng chốt phong cách: Token, Primitive & 2 màn mẫu (`/blogs`, `/courses`)

**Giai đoạn:** Giao diện (cổng duyệt gu trước khi sửa rộng) · **Đổi giao diện:** Có

### Phạm vi
- Cập nhật [`UI_GUIDE.md`](../docs/design/UI_GUIDE.md): thay dòng 57 bằng luật phẳng/Anti-AI, kỷ luật 1 màu nhấn + tag trung tính.
- Áp hệ màu mục 3 vào `tokens.css` (+ cập nhật `tokens.test.ts` và thêm token `--primary-soft` cho active sidebar/tint nhẹ).
- Làm phẳng `button.tsx`, `card.tsx`, `badge.tsx` (gỡ gradient bóng nhựa, `inset` glow, `backdrop-blur-xs`, bóng nặng).
- Sửa ngay 3 lỗi nặng nhất trên `BlogsPage.tsx`, `ArticleCard.tsx`, `CoursesPage.tsx`, `courseParts.tsx`:
  - Gỡ badge độ khó đè ảnh bìa ở `CourseCard`; lọc bỏ tag trùng tên chủ đề.
  - Gọn hóa bộ lọc 22 pill ở `BlogsPage` thành `NativeSelect` chủ đề (hoặc 1 hàng gọn), bỏ staggered `animationDelay` và `hover:-translate-y`.
  - Đưa toàn bộ tag phụ trên card về xám Slate trung tính, tối đa 1 nhãn danh mục/cấp độ có màu dịu, gọn chân tác giả (bỏ nhãn `TÁC GIẢ`, bỏ `ring-2 ring-offset-2`).

### Kế hoạch thực thi
- **File cần đụng:** `docs/design/UI_GUIDE.md`, `app/src/styles/tokens.css`, `tokens.test.ts`, `app/src/components/ui/button.tsx`, `card.tsx`, `badge.tsx`, `app/src/components/articles/ArticleCard.tsx`, `app/src/pages/Blogs/BlogsPage.tsx`, `app/src/pages/Courses/CoursesPage.tsx`, `courseParts.tsx`.
- **Phần dùng lại:** `cn`, `toneFor`, `Pagination`, `EmptyState`, `UserAvatar`.
- **Bẫy đã biết:** `tokens.test.ts` khóa 19 cặp hex và cấm `.dark`; `ArticleCard` dùng lại ở `SavedArticlesPage` — giữ nguyên props; `BlogsPage.test.tsx` kiểm lọc theo chủ đề qua `aria-label`/control nên giữ accessible name rõ ràng khi chuyển sang `NativeSelect`.

### UI
- Kiểm trực tiếp cả Light và Dark trên Chrome tại `/blogs` và `/courses` (1440px + 390px) để chốt gu trước khi sang Task 1.

### Xong khi
- [ ] Không còn đè badge trên ảnh bìa `/courses`, không còn trùng chủ đề/tag, không còn 3 hàng pill cầu vồng ở `/blogs`.
- [ ] Light mode phân tầng rõ (card `#ffffff` trên nền `#f8fafc`), Dark mode `#1e293b` trên `#0f172a`, không còn gradient/glow nhựa trên `Button`/`Card`/`ArticleCard`/`CourseCard`.
- [ ] `npx vitest run src/styles/tokens.test.ts src/pages/Blogs/BlogsPage.test.tsx src/pages/Courses/CoursesPage.test.tsx` + `npm run build` trong `app/` đạt.
- [ ] Người dùng duyệt trực tiếp trên trình duyệt trước khi mở Task 1.

---

## Task 1 — Khung Shell (Sidebar + Topbar 64px), Markdown & Layout dùng chung

**Giai đoạn:** Giao diện · **Đổi giao diện:** Có

### Phạm vi
- Tạo `app/src/components/layout/PageChrome.tsx` (`PageHeader`, `FilterBar`, `StatTile`) dùng chung toàn app.
- Thêm **Topbar cố định `64px`** (`app/src/components/layout/Topbar.tsx`, gắn trong `App.tsx`) giống `javabuilder.online`: nút mở menu trên mobile, nút **đổi Dark/Light 1 chạm**, nút **đổi VI/EN 1 chạm**, và nút Đăng nhập/Đăng ký gọn (khi chưa đăng nhập) hoặc thông tin tài khoản (khi đã đăng nhập) — giải phóng chân Sidebar khỏi khối nút Đăng nhập bị ép sát đáy. Vẫn giữ nguyên route `/settings/theme` và `/settings/language`.
- Nâng cấp `Sidebar`, `AdminSidebar`, `ModeratorSidebar`: mục active có **vạch dọc 4px bên trái** + nền `--primary-soft` + chữ màu nhấn đậm (rõ ràng ở cả Light và Dark); bỏ `animate-in` giật menu con.
- Sửa `MarkdownContent.tsx` + token `--code-*`: inline code nền trung tính (`bg-muted text-foreground border-border`), list marker `text-muted-foreground`, code block `text-[13px] leading-[1.5] p-4` gọn gàng.
- Đồng bộ `Brand.tsx`, `EmptyState.tsx`, `Pagination.tsx`, `UserAvatar.tsx` (bỏ màu neon gắt ở avatar chữ cái).

### Kế hoạch thực thi
- **File cần đụng:** `app/src/components/layout/PageChrome.tsx` (mới), `Topbar.tsx` (mới), `Sidebar.tsx`, `AdminSidebar.tsx`, `ModeratorSidebar.tsx`, `AccountIdentity.tsx`, `app/src/App.tsx`, `Brand.tsx`, `MarkdownContent.tsx`, `tokens.css` (`--code-*`), `EmptyState.tsx`, `Pagination.tsx`, `UserAvatar.tsx`.
- **Phần dùng lại:** `Sidebar*` shadcn, `Button`, `Tooltip`.
- **Bẫy đã biết:** `Sidebar.test.tsx` kiểm nhãn nút/link, trạng thái thu gọn `localStorage` và hiển thị theo role — giữ nguyên link/label cần thiết; `CourseFrame.tsx` có topbar riêng (sẽ nối đổi theme 1 chạm ở Task 2); `MarkdownContent.test.tsx` kiểm `slugify`, `CopyButton`, `imageAllowed`.

### UI
- Kiểm Light/Dark × desktop/mobile trên Sidebar (Reader/Author/Admin/Moderator), Topbar 1-click theme/lang, và 1 bài có code block + bảng.

### Xong khi
- [ ] Đổi Light/Dark và VI/EN chỉ cần 1 chạm ở Topbar mà không chuyển trang; `/settings/*` vẫn hoạt động.
- [ ] Active item trên Sidebar có vạch dọc bên trái và tương phản rõ ở cả Light & Dark.
- [ ] Inline code dùng nền trung tính, code block có `leading-[1.5]` không còn khoảng trống thừa.
- [ ] `npx vitest run src/components/layout/Sidebar.test.tsx src/components/MarkdownContent.test.tsx src/App.test.tsx` + `npm run build` trong `app/` đạt.

---

## Task 2 — Khối Đọc & Học chính (Home, Blog Detail, Course Detail & Lesson)

**Giai đoạn:** Giao diện · **Đổi giao diện:** Có

### Phạm vi
- **Trang chủ (`HomePage.tsx`):** xóa `✦`, 5 chip cầu vồng trang trí và 3 hộp mockup giả; dựng lại theo phương án người dùng chốt ở mục 4 (khuyến nghị: Hero gọn kiểu `javabuilder.online` + dải nội dung thật Khóa học / Bài viết / Ôn phỏng vấn với thanh dọc màu nhấn cạnh H2).
- **Bài viết (`BlogDetailPage.tsx`, `SavedArticlesPage.tsx`):** thanh progress đọc phẳng `2px bg-primary`, bỏ `<Sparkles>` ở Tóm tắt, bỏ banner 3 màu ở card tác giả, bỏ cover kính mờ/radial gradient, bố cục đọc 2 cột sạch kiểu `javabuilder.online`.
- **Khóa học (`CourseOverviewPage.tsx`, `CourseFrame.tsx`, `CourseLessonPage.tsx`, `MyCoursesPage.tsx`):**
  - `CourseOverviewPage`: xóa `blur-3xl`/gradient; sửa lỗi **9 pill trên H1** (đưa H1 lên ngay dưới 1 dòng eyebrow gọn, chuyển chương/bài/tag trung tính xuống dưới mô tả); gộp ảnh bìa vào cột phải khối đầu thay vì lặp 1 card khổng lồ bên dưới.
  - `CourseLessonPage`: sửa header bài học `justify-between items-start gap-4` để nút `AI Tutor` không rớt dòng trống; làm phẳng khung nội dung & thanh điều hướng bài trước/sau.
  - `CourseFrame`: nút đổi sáng/tối trên thanh học bài đổi theme trực tiếp tại chỗ thay vì nhảy sang `/settings/theme`; bỏ `shadow-[inset...]`.

### Kế hoạch thực thi
- **File cần đụng:** `app/src/pages/Home/HomePage.tsx` (+ `data/i18n.ts`), `app/src/pages/Blogs/BlogDetailPage.tsx`, `SavedArticlesPage.tsx`, `app/src/pages/Courses/CourseOverviewPage.tsx`, `CourseFrame.tsx`, `CourseLessonPage.tsx`, `MyCoursesPage.tsx`.
- **Phần dùng lại:** `PageHeader`, `FilterBar`, `ArticleCard`, `CourseCard`, `MarkdownContent`, `LessonTutorSheet`, `publicCourses`/`publicArticles`/`publicInterviews` (nếu Home đổ dữ liệu thật).
- **Bẫy đã biết:** Giữ nguyên luồng ghi danh/mua/VietQR/PayOS ở `CourseOverviewPage`, cơ chế TOC/save ở `BlogDetailPage`, và giữ `<Sparkles>` cho `LessonTutorSheet` (AI thật).

### UI
- Kiểm Light/Dark × desktop/mobile cho Home, Blog Detail, Course Overview, Course Lesson.

### Xong khi
- [ ] `HomePage` không còn mockup giả/`✦`; `CourseOverviewPage` không còn 9 pill đè trên H1 hay ảnh lặp; `CourseLessonPage` không rớt dòng nút AI; nút theme trên `CourseFrame` đổi tại chỗ.
- [ ] `BlogDetailPage` không còn thanh progress cầu vồng, `<Sparkles>` ở Tóm tắt hay banner 3 màu.
- [ ] Các file test của `Blogs` và `Courses` + `npm run build` trong `app/` đạt.

---

## Task 3 — Khối Luyện tập, Phỏng vấn, Diễn đàn & Nhắn tin

**Giai đoạn:** Giao diện · **Đổi giao diện:** Có

### Phạm vi
- **`Practice/*`:** gỡ 4 điểm `blur-3xl` và `bg-linear-to-br` trên Intro, Attempt, Result, History; đưa `PracticeListPage` về chuẩn `PageHeader` + `FilterBar` (tìm kiếm trái, select phải, có số đếm); bỏ `hover:-translate-y-0.5`.
- **`Interview/*` & [`topicIcons.tsx`](../app/src/pages/Admin/topicIcons.tsx):**
  - Sửa `TopicIcon` / `iconFill` để logo tối màu như **PostgreSQL** hiển thị rõ trong Dark mode (nâng ngưỡng luminance hoặc dùng nền ô icon tương phản cao).
  - Mở hero `InterviewTopicsPage` thành khối đầu nền surface sạch (không đóng hộp card-trong-card, không `blur-3xl`, không `<Sparkles>`), chip cấp độ trung tính, đồng bộ `max-w-7xl`; gỡ `blur-3xl` ở `InterviewStudyPage`; giữ `<Sparkles>` cho AI nhận xét ở `InterviewDetailPage`.
- **`Forum/*`:** mở rộng `ForumListPage` lên `max-w-7xl` ngang hàng các trang khác, đổi bộ lọc nhiều tầng thành `FilterBar` 1 chuẩn (tab + tìm kiếm + chọn chủ đề, tự lọc không cần nút submit dư thừa), thẻ câu hỏi dạng hàng sạch có ô số liệu gọn kiểu Q&A `javabuilder.online`.
- **`MessagesPage.tsx`:** đồng bộ bề mặt Slate phẳng mới, tinh chỉnh viền và độ tương phản bong bóng chat ở cả Light & Dark.

### Kế hoạch thực thi
- **File cần đụng:** `app/src/pages/Practice/**`, `app/src/pages/Interview/**`, `app/src/pages/Admin/topicIcons.tsx`, `app/src/pages/Forum/**`, `app/src/pages/Messages/MessagesPage.tsx`.
- **Phần dùng lại:** `PageHeader`, `FilterBar`, `MarkdownContent`, `EmptyState`, `Pagination`.
- **Bẫy đã biết:** Giữ `?q=<id>` ở `InterviewStudyPage`, cờ `viewer.*` ở `ForumQuestionDetailPage`, và test `topicIcons.test.ts` (nếu có) khi chỉnh `iconFill`.

### UI
- Kiểm Light/Dark × desktop/mobile cho Practice, Interview (đặc biệt kiểm logo PostgreSQL ở Dark mode), Forum, Messages.

### Xong khi
- [ ] Logo tối màu (PostgreSQL) nhìn rõ trên `/interview` ở cả Dark và Light; không còn `blur-3xl`/gradient trên Practice và Interview.
- [ ] `PracticeListPage`, `InterviewTopicsPage`, `ForumListPage` đồng nhất `max-w-7xl` + `PageHeader` + `FilterBar`.
- [ ] Các file test tương ứng của `Practice`, `Interview`, `Forum`, `Messages` + `npm run build` trong `app/` đạt.

---

## Task 4 — Khối Auth, Tài khoản & Không gian Tác giả

**Giai đoạn:** Giao diện · **Đổi giao diện:** Có

### Phạm vi
- **`AuthLayout`, `Login`, `Register`, `ForgotPassword`:** gỡ `blur-3xl` và `slide-in-from-bottom-2`, card phẳng gọn sắc nét trên nền `#f8fafc` / `#0f172a`.
- **`Profile`, `Settings`, `Payments` (`OrdersPage`, `OrderDetailPage`):** dùng `PageHeader`, nâng `OrdersPage` lên `max-w-7xl`, bỏ hover nảy ở `SettingsLayout`.
- **`Author/*`:** gom 4 trang danh sách (Bài viết, Khóa học, Bài tập, Câu hỏi phỏng vấn) về cùng 1 khuôn `PageHeader` + `FilterBar` + hàng thẳng cột (1 badge `statusTone`, nút hành động thẳng hàng); bỏ `animate-ping` ở `ExerciseEditorPage`; chuẩn hóa thanh sticky các Editor thành nền đặc; đồng bộ `AuthorRevenuePage` với `StatTile` + `tabular-nums`.

### Kế hoạch thực thi
- **File cần đụng:** `app/src/components/auth/AuthLayout.tsx`, `app/src/pages/Login/**`, `Register/**`, `Profile/**`, `Settings/**`, `Payments/**`, `app/src/pages/Author/**`.
- **Phần dùng lại:** `PageHeader`, `FilterBar`, `StatTile`, `ArticleStatusBadges`, `CourseAiSheet`, `MarkdownComposer`.
- **Bẫy đã biết:** Giữ nguyên cơ chế `/new` → `/:id/edit` không mất state trong `App.tsx`; không đổi điều kiện khóa sửa theo trạng thái duyệt.

### UI
- Kiểm Light/Dark × desktop/mobile cho Login, Profile, Orders, Author Blogs, 1 Editor, Author Revenue.

### Xong khi
- [ ] `AuthLayout` không còn `blur-3xl`; `ExerciseEditorPage` không còn `animate-ping`.
- [ ] 4 danh sách tác giả đồng nhất `PageHeader` + `FilterBar` + hàng danh sách.
- [ ] Các file test tương ứng của `Login`, `Register`, `Profile`, `Payments`, `Author` + `npm run build` trong `app/` đạt.

---

## Task 5 — Khối Quản trị & Kiểm duyệt (`Admin/*`, `Moderator/*`)

**Giai đoạn:** Giao diện · **Đổi giao diện:** Có

### Phạm vi
- `AdminDashboardPage`, `ModeratorDashboardPage`, `DashboardCharts`: đồng bộ bề mặt Slate mới, giữ nguyên cấu trúc bảng/số liệu vừa chốt ở `dashboard-stats`.
- Các trang Admin (`AuthorApplications`, `AdminUsers`, `Taxonomy`, `AdminOrders`, `AdminRevenue`, `AdminPayouts`, `AdminCommission`): đồng bộ `max-w-7xl` (`AdminCommission` giữ `max-w-4xl`), dùng `PageHeader`, `FilterBar`, `StatTile`, hàng thẳng cột `divide-y divide-border`, số liệu `tabular-nums`, màu chỉ dùng cho trạng thái.
- Các hàng đợi Moderator (`Articles`, `Courses`, `Exercises`, `InterviewQuestions`, `Reports`, các trang Detail và `ArticleStats`): đồng bộ `ArticleStats` với `StatTile` (giữ nguyên export/props), 5 hàng đợi dùng 1 khuôn; `ModeratorReportsPage` đồng bộ `max-w-7xl` và segmented control sắc nét.

### Kế hoạch thực thi
- **File cần đụng:** `app/src/pages/Admin/**`, `app/src/components/DashboardCharts.tsx`, `app/src/pages/Moderator/**`.
- **Phần dùng lại:** `PageHeader`, `FilterBar`, `StatTile`, `AdminPagination`, `Pagination`, `EmptyState`, `AlertDialog`, `Sheet`.
- **Bẫy đã biết:** Giữ thanh bulk action ở `AdminUsersPage`, thanh action mobile ở `Moderator*DetailPage`, và cấu trúc `<table>`/`<dl>` + giữ số cũ khi tải lại ở 2 trang Dashboard.

### UI
- Kiểm Light/Dark × desktop/mobile cho Admin Dashboard, Admin Users, Admin Orders, Admin Revenue, Moderator Articles, Moderator Reports.

### Xong khi
- [ ] Toàn bộ danh sách Admin và Moderator đồng nhất `PageHeader`, `FilterBar`, `max-w-7xl`, `tabular-nums`, tiết chế badge màu.
- [ ] Các file test tương ứng của `Admin` và `Moderator` + `npm run build` trong `app/` đạt.

---

## 4. 4 quyết định ngắn cần bạn chốt trước khi bắt đầu Task 0

1. **Màu nhấn thương hiệu (giữ nguyên bề mặt Slate giống `javabuilder.online`):**
   - **A (Khuyến nghị):** Giữ xanh thương hiệu TechVerse (`#0056d2` Light / `#60a5fa` Dark) để khớp logo TechVerse.
   - **B:** Đổi sang cam ấm giống `javabuilder.online` (`#c2410c` Light / `#fb923c` Dark — bản đạt WCAG AA ≥ 4.5:1).
2. **Theme mặc định khi người dùng mới vào lần đầu:**
   - **A (Giống `javabuilder.online`):** **Light mode mặc định** (`#f8fafc` + card `#ffffff`), chuyển Dark 1 chạm trên Topbar.
   - **B:** Giữ **Dark mode mặc định** (`#0f172a` + card `#1e293b`), chuyển Light 1 chạm trên Topbar.
3. **Trang chủ (`HomePage`):**
   - **A (Giống `javabuilder.online` — khuyến nghị):** Bỏ 3 hộp mockup giả, hiển thị **dữ liệu thật mới nhất** từ API công khai đã có (Khóa học, Bài viết, Ôn phỏng vấn) + Hero gọn.
   - **B:** Giữ không gọi API (theo D-015/D-016), chỉ giữ Hero gọn + 4 khối lối vào sạch không mockup giả.
4. **Thứ tự bắt đầu:** Chốt làm **Task 0 trước** để mở trực tiếp trên `localhost:3000` xem Light/Dark tại `/blogs` và `/courses`, bạn ưng mắt rồi mới làm tiếp Task 1 → 5?

## Quyết định của người dùng

Chốt theo: Người dùng duyệt plan ngày 2026-12-04; áp các phương án khuyến nghị (bề mặt Slate chuẩn `javabuilder.online`, màu nhấn xanh TechVerse `#0056d2`/`#60a5fa`, triển khai tuần tự từ Task 0 để chốt gu trực tiếp trên trình duyệt trước khi mở Task 1 → 5).
