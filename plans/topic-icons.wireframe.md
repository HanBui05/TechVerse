# Topic icons — Wireframe cổng trước Task 2

Trạng thái: **người dùng duyệt 2026-12-06**, đồng ý cả 2 mục ở phần 3 theo khuyến nghị. Nguồn: `topic-icons.md` (Task 2: phạm vi, bảng lỗi, copy vi/en), code hiện tại (`TaxonomyPage.tsx` khối icon ~460–520, `topicIcons.tsx` `TopicIcon`, `ArticleCard.tsx`, chip lọc `BlogsPage.tsx`/`CoursesPage.tsx`), `docs/design/UI_GUIDE.md`. Wireframe chỉ chốt bố cục, trạng thái và kích cỡ ô icon. Bố cục trang và form giữ nguyên, chỉ phần icon đổi.

Ký hiệu: `[Nút]` · `▣` icon Iconify thật (đủ màu) · `(JA)` chữ cái đầu trong ô · `▓` ô đang tải · `⟳` thử lại · `🔍` ô tìm. Desktop 1280, mobile 390.

**Ngoài màn:** icon cho thẻ (tag), tải SVG riêng, đổi bố cục các trang công khai.

## 0. Quy ước chung

- **Ô icon (`TopicIcon`)**: ô vuông `rounded-xl border-border bg-secondary/70` (dark `bg-secondary`), icon chiếm khoảng 58 % ô, giữ màu gốc của logo. Chưa có icon, đang tải, tải lỗi hoặc id không tồn tại: hiện chữ cái đầu `text-muted-foreground`. Không báo lỗi ở trang công khai.
- **Hai cỡ dùng chung một component:**
  - *Ô lớn* (≥ 36 px: ảnh bìa trống của thẻ, hero chi tiết, danh sách Admin, ô xem trước form, trang chủ, phỏng vấn): có ô nền + viền, chữ cái đầu 2 ký tự.
  - *Ô nhỏ* (14–16 px, nằm trong chip lọc, Badge chủ đề, link nhanh): bỏ nền và viền, chỉ icon. Không có icon thì hiện **1 chữ cái đầu** trong ô tròn 16 px `bg-secondary` chữ 10 px, để không vỡ chiều cao chip.
- Ảnh bìa trống của thẻ và hero chi tiết bài viết hiện có ô `bg-primary-soft` + icon `text-accent-text`. Ô này đổi sang ô trung tính ở trên, vì logo nhiều màu trên nền xanh nhạt dễ lệch tông. Badge chủ đề vẫn giữ nền `primary-soft`, chỉ thay icon bên trong.
- Logo nhiều màu không đổi theo theme (đã chốt). Admin thấy ngay ở ô xem trước; logo tối thì chọn bản `simple-icons:`/`devicon:` một màu (theo màu chữ).
- Vùng chạm ≥ 44 px trên cảm ứng (`pointer-coarse:min-h-11 min-w-11`), focus ring, `aria-pressed` trên ô kết quả, nhãn ô = id (`logos:java`). Kết quả đếm đọc qua `aria-live="polite"`.

---

## 1. Admin `/admin/topics` — khối chọn icon trong dialog Tạo/Sửa chủ đề

Bố cục dialog giữ nguyên (Tên, Mô tả, fieldset “Icon”, footer). Chỉ nội dung fieldset đổi.

### 1-1 Desktop — chưa gõ (gợi ý theo tên + phổ biến)

```
┌ Icon ─────────────────────────────────────────────────────────────┐
│ ┌──┐                                                               │
│ │▣ │  logos:java                                     [× Bỏ icon]   │  ← xem trước, ô lớn 44 px
│ └──┘                                                               │
│ ┌🔍 Tìm icon ─────────────────────────────────────────────────────┐│
│ └─────────────────────────────────────────────────────────────────┘│
│ Gợi ý theo tên chủ đề · gõ để tìm trong hàng nghìn icon            │  ← iconHint
│ (logos, devicon, lucide, simple-icons)                             │
│ ┌────┐┌────┐┌────┐┌────┐┌────┐┌────┐                               │
│ │ ▣  ││ ▣  ││ ▣  ││ ▣  ││ ▣  ││ ▣  │   lưới 6 cột, ô 48 px,       │
│ └────┘└────┘└────┘└────┘└────┘└────┘   ô đang chọn = nền primary    │
│ ┌────┐┌────┐┌────┐ …                    cuộn trong max-h-56         │
└────────────────────────────────────────────────────────────────────┘
```

- Chưa chọn: dòng xem trước hiện `(JA)` + “Chưa chọn — hiện chữ cái đầu” (copy hiện có), không có nút “Bỏ icon”.
- Gợi ý khi chưa gõ = kết quả tìm theo tên chủ đề (nếu tên có) rồi tới danh sách `POPULAR` id Iconify. Tên rỗng thì chỉ có danh sách phổ biến.
- Hover ô kết quả: tooltip trình duyệt (`title`) là id.

### 1-2 Desktop — đang tìm (sau debounce)

```
│ ┌🔍 database ─────────────────────────────────────────────────────┐│
│ Đang tìm icon…                                                      │  ← iconSearching
│ ┌────┐┌────┐┌────┐┌────┐┌────┐┌────┐                               │
│ │ ▓  ││ ▓  ││ ▓  ││ ▓  ││ ▓  ││ ▓  │   Skeleton 1 hàng             │
│ └────┘└────┘└────┘└────┘└────┘└────┘                               │
```

### 1-3 Desktop — có kết quả

```
│ ┌🔍 database ─────────────────────────────────────────────────────┐│
│ 96 kết quả                                                          │  ← iconCount
│ ┌────┐┌────┐┌────┐┌────┐┌────┐┌────┐                               │
│ │ ▣  ││ ▣  ││ ▣  ││ ▣  ││ ▣  ││ ▣  │   từng ô tải SVG riêng;       │
│ └────┘└────┘└────┘└────┘└────┘└────┘   chưa tải xong = ô trống     │
│ … (tối đa 96, cuộn trong khung)                                     │
```

### 1-4 Desktop — rỗng

```
│ ┌🔍 qwertyzzz ────────────────────────────────────────────────────┐│
│ Không tìm thấy icon phù hợp. Thử từ khóa tiếng Anh, ví dụ           │  ← iconSearchEmpty
│ "database".                                                         │
```

### 1-5 Desktop — lỗi (mạng hoặc Iconify lỗi)

```
│ ┌🔍 java ─────────────────────────────────────────────────────────┐│
│ ┌ role=alert ─────────────────────────────────────────────────────┐│
│ │ Không tải được danh sách icon. Bạn vẫn có thể lưu chủ đề. [⟳ Thử lại] ││  ← iconSearchError + retry
│ └─────────────────────────────────────────────────────────────────┘│
```

- Icon đang chọn vẫn giữ, nút Lưu vẫn bấm được. Lưu bị 400 (icon sai) thì hiện lỗi chung của form như hiện tại.
- Lỗi cũng áp dụng khi chưa gõ mà tìm theo tên chủ đề lỗi: vẫn hiện danh sách phổ biến bên dưới thông báo.

### 1-6 Mobile 390 (dialog full width)

```
┌ Icon ───────────────────────────┐
│ ┌──┐ logos:java                 │
│ │▣ │              [× Bỏ icon]   │  ← nút xuống cùng hàng, bọc khi chật
│ └──┘                            │
│ ┌🔍 Tìm icon ──────────────────┐│  ← cao 44 px
│ └──────────────────────────────┘│
│ Gợi ý theo tên chủ đề · gõ để…  │
│ ┌────┐┌────┐┌────┐┌────┐        │  ← lưới 4 cột, ô 48 px
│ │ ▣  ││ ▣  ││ ▣  ││ ▣  │        │
│ └────┘└────┘└────┘└────┘        │
└─────────────────────────────────┘
```

Các trạng thái đang tìm / rỗng / lỗi giống desktop, chữ tự xuống dòng, nút “Thử lại” xuống dòng dưới thông báo, cao 44 px.

### 1-7 Danh sách chủ đề (hàng trong Card, không đổi bố cục)

```
│ ┌──┐ Java                 Đang hiện   …  │   ← có icon: ô lớn ▣
│ │▣ │ JVM, Spring…                         │
│ └──┘                                      │
│ ┌──┐ Kiến trúc phần mềm   Đang hiện   …  │   ← không icon: (KI)
│ │KI│                                      │
│ └──┘                                      │
```

---

## 2. Trang công khai

### 2-1 Thẻ bài viết (`ArticleCard`, dùng ở `/blogs`, trang đã lưu) — không có ảnh bìa

```
có icon                                   không icon
┌──────────────────────────────┐          ┌──────────────────────────────┐
│          ┌────┐              │          │          ┌────┐              │
│          │ ▣  │  ô lớn 44 px │          │          │ JA │  (chữ cái đầu)│
│          └────┘              │          │          └────┘              │
│           Java               │          │      Kiến trúc phần mềm      │
├──────────────────────────────┤          ├──────────────────────────────┤
│ (▣ Java)     5 phút · 2 ngày │          │ ((K) Kiến trúc…) 5 phút · …  │
│ Tiêu đề bài viết…            │          │ Tiêu đề bài viết…            │
└──────────────────────────────┘          └──────────────────────────────┘
```

- Có ảnh bìa thì chỉ Badge chủ đề đổi icon (ô nhỏ trong Badge).
- Thẻ khóa học (`courseParts`) và chi tiết khóa học (`CourseOverviewPage` Badge) theo cùng quy tắc: ô lớn ở chỗ đang hiện icon to, ô nhỏ trong Badge.

### 2-2 Chip lọc chủ đề (`/blogs`, `/courses`) — desktop

```
[▦ Tất cả] [▣ Java] [▣ Docker] [(K) Kiến trúc phần mềm] [▣ React]
  ↑ giữ LayoutGrid   ↑ ô nhỏ 14 px      ↑ không icon: 1 chữ cái trong ô tròn 16 px
```

- Chip đang chọn: nền `primary`, chữ `primary-foreground`. Logo màu vẫn giữ màu gốc; ô chữ cái đầu đổi sang `bg-primary-foreground/20` để còn thấy được.

### 2-3 Chip lọc — mobile 390

```
[▦ Tất cả] [▣ Java] [▣ Docker] [(K) Kiến…→   ← một hàng, cuộn ngang như hiện tại, chip cao 44 px trên cảm ứng
```

### 2-4 Chi tiết bài viết (`BlogDetailPage`)

- Hero không ảnh bìa: ô lớn 64 px (thay ô `primary-soft` hiện tại).
- Dòng chủ đề cạnh tiêu đề: ô 32 px.
- “Cùng chủ đề” (bài liên quan không ảnh bìa): ô 24 px không viền; link nhanh “Bài cùng chủ đề Java”: ô nhỏ 16 px.

### 2-5 Trang chủ, Phỏng vấn

Bố cục không đổi. Các chỗ đã dùng `TopicIcon` chỉ bỏ tham số `icons`. Hiện đúng logo ngay sau khi Task 2 xong (Task 1 đổi dữ liệu thành id Iconify).

---

## 3. Cần người dùng duyệt

1. **Ô nhỏ khi chưa có icon** (chip, Badge, link nhanh): hiện 1 chữ cái trong ô tròn 16 px. **Khuyến nghị: đồng ý**; phương án khác là không hiện gì ở ô nhỏ (chip chỉ có chữ).
2. **Ảnh bìa trống và hero chi tiết bài viết đổi ô `primary-soft` sang ô trung tính** (`bg-secondary`) cho logo màu. **Khuyến nghị: đồng ý.**
