# Wireframe — Interview browse

Spec: [`interview-browse.md`](interview-browse.md). Chờ người dùng duyệt trước khi code Task 2. Ký hiệu: `[logo]` = logo chủ đề (simple-icons, `TopicIcon`), `(i)` = icon lucide trong ô màu, `[Dễ]/[Vừa]/[Khó]` = chip cấp độ màu (xanh lá / hổ phách / hồng), `○` chưa ôn, `●` đã ôn.

## 1. `/interview` — Tổng quan chủ đề

### Desktop (≥1024px)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  [logo mờ]                    ( ✦ Ôn phỏng vấn )                  [logo mờ]  │  ← glow primary rất nhẹ ở nền,
│                                                                              │    4–6 logo của các chủ đề nhiều câu
│  [logo mờ]          Ôn  PHỎNG VẤN  theo chủ đề                    [logo mờ]  │    nhất, mờ ~15%, aria-hidden,
│                         ^^^^^^^^^ màu accent-text                            │    ẩn dưới 1024px
│         Câu hỏi tự luận theo từng công nghệ, có gợi ý, đáp án mẫu            │
│                và AI nhận xét câu trả lời của bạn.                           │
│                                                                              │
│        ┌────────────────┬────────────────┬────────────────┐                  │
│        │ (≡) 8          │ (◫) 7          │ (↗) 3          │  ← thanh số liệu │
│        │    CÂU HỎI     │    CHỦ ĐỀ      │    CẤP ĐỘ      │    trong 1 card  │
│        └────────────────┴────────────────┴────────────────┘                  │
│        ┌──────────────────────────────────────────────────┐                  │
│        │ 🔍 Tìm chủ đề…                                    │                  │
│        └──────────────────────────────────────────────────┘                  │
│        [★ Câu đã lưu]  [✓ Câu đã ôn]  [☰ Xem tất cả câu hỏi]  ← chỉ khi đăng nhập│
│                                                            (khách: chỉ nút cuối)│
└──────────────────────────────────────────────────────────────────────────────┘

┌───────────────────────┐ ┌───────────────────────┐ ┌───────────────────────┐
│ [logo]            2   │ │ [logo]            1   │ │ [logo]            1   │
│                CÂU HỎI│ │                CÂU HỎI│ │                CÂU HỎI│  ← số to 24/700 accent-text
│ Spring Boot           │ │ Java Core             │ │ React                 │  ← 16/700
│ Xây dựng backend theo │ │ Nền tảng Java, lập    │ │ Giao diện thành phần, │  ← mô tả 14 muted, 2 dòng
│ lớp, tiêm phụ thuộc…  │ │ trình hướng đối tượng…│ │ hooks và quản lý…     │
│ [Vừa 1] [Khó 1]       │ │ [Dễ 1]                │ │ [Dễ 1]                │  ← chỉ cấp độ có câu, kèm số
│ ▓▓▓▓▓░░░░ Đã ôn 1/2   │ │                       │ │                       │  ← chỉ khi đăng nhập
│───────────────────────│ │───────────────────────│ │───────────────────────│
│ Ôn chủ đề này       → │ │ Ôn chủ đề này       → │ │ Ôn chủ đề này       → │  ← cả thẻ là link
└───────────────────────┘ └───────────────────────┘ └───────────────────────┘
   lưới 3 cột (≥1024), 2 cột (≥640), 1 cột (mobile); gap 24; thẻ bo 10, hover viền primary/40
```

### Mobile (390px)

```
┌──────────────────────────┐
│   ( ✦ Ôn phỏng vấn )     │
│  Ôn PHỎNG VẤN theo chủ đề│  ← H1 28px, không logo trang trí
│  Câu hỏi tự luận theo…   │
│ ┌──────┬──────┬──────┐   │
│ │(≡) 8 │(◫) 7 │(↗) 3 │   │  ← 3 ô vẫn một hàng, chữ nhãn 11px
│ └──────┴──────┴──────┘   │
│ [🔍 Tìm chủ đề…        ] │
│ [★ Đã lưu] [✓ Đã ôn]     │  ← xuống dòng khi thiếu chỗ (không cuộn ngang)
│ [☰ Tất cả câu hỏi]       │
├──────────────────────────┤
│ [logo] Spring Boot    2  │  ← thẻ gọn: logo 40 + tên + số trên 1 hàng
│ Xây dựng backend…        │
│ [Vừa 1] [Khó 1]          │
│ ▓▓▓▓░░░ Đã ôn 1/2      → │
├──────────────────────────┤
│ …                        │
└──────────────────────────┘
```

### Trạng thái

| Trạng thái | Hiển thị |
|---|---|
| Đang tải | hero hiện ngay (số liệu là skeleton 3 ô), lưới 6 skeleton thẻ cao 220 |
| Lỗi tải `topics` | hero vẫn hiện, thay lưới bằng khối lỗi hồng + nút Thử lại |
| Rỗng (không chủ đề) | `EmptyState` icon `MessageSquareQuote` + `noTopics`; ẩn ô tìm |
| Tìm không khớp | `EmptyState` icon `Search` + `noTopicMatch` + link `searchAllQuestions` → `/interview/questions?keyword=` |
| Logo chưa nạp | ô logo hiện chữ viết tắt (hành vi sẵn có của `TopicIcon`) |

## 2. `/interview/topics/:topicId?q=<id>` — Ôn theo chủ đề

### Desktop (≥1024px)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ‹ Tất cả chủ đề                                                              │  ← link về /interview
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ [logo 56]  Spring Boot                                  ✓ Đã ôn 1/2 (50%)│ │  ← chip tiến độ (đăng nhập)
│ │            Xây dựng backend theo lớp, tiêm phụ thuộc, giao dịch…         │ │
│ │            [Vừa 1] [Khó 1]   · 2 câu hỏi                                 │ │
│ │            ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░                                │ │  ← thanh tiến độ mỏng
│ └──────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│ ┌────────────────────────┐ ┌───────────────────────────────────────────────┐ │
│ │ [🔍 Tìm câu hỏi…     ] │ │ Câu 1/2   [Vừa]   [💡 Có gợi ý]   [○ Đánh dấu │ │
│ │ (Tất cả)(Dễ)(Vừa)(Khó) │ │                                    đã ôn]  [★]│ │
│ │ (Chưa ôn)              │ │                                               │ │
│ │────────────────────────│ │ Vì sao nên tiêm phụ thuộc qua constructor     │ │  ← câu hỏi (markdown) 20/700
│ │▌● 1. Vì sao nên tiêm   │ │ thay vì @Autowired trên trường?               │ │
│ │▌  phụ thuộc qua…  [Vừa]│ │                                               │ │
│ │  ○ 2. Vì sao gọi một   │ │ ─────────────────────────────────────────────── │
│ │    phương thức… [Khó]  │ │ [💡 Xem gợi ý]  [👁 Xem đáp án mẫu]            │ │  ← như hiện có
│ │                        │ │ ┌───────────────────────────────────────────┐ │ │
│ │                        │ │ │ 💡 GỢI Ý (nền hổ phách nhạt)              │ │ │  ← chỉ khi mở
│ │                        │ │ └───────────────────────────────────────────┘ │ │
│ │                        │ │ ┌───────────────────────────────────────────┐ │ │
│ │ [Tải thêm câu hỏi]     │ │ │ ✦ TỰ TRẢ LỜI VÀ NHẬN XÉT AI               │ │ │  ← card AI như hiện có,
│ └────────────────────────┘ │ │ [textarea]                    0/4.000     │ │ │    nằm trong cột phải
│   cột trái 300px, sticky   │ │ Còn 4/5 lượt            [✦ Nhận xét AI]   │ │ │
│   top 16, cuộn riêng       │ │ └───────────────────────────────────────────┘ │ │
│   câu đang mở: viền trái   │ │                                               │ │
│   primary + nền primary/8  │ │ [‹ Câu trước]                 [Câu tiếp theo ›]│ │  ← nút tiếp = primary
│                            │ └───────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```

- Mỗi hàng cột trái: `○/●` (khách: số thứ tự thay vòng tròn) + câu hỏi chữ thuần tối đa 3 dòng + chip cấp độ nhỏ; cả hàng là nút chọn (`aria-current` cho câu đang mở).
- “Câu trước/tiếp” đi theo danh sách **đang lọc**; ở đầu/cuối thì nút tương ứng `disabled`.
- Đổi câu: cuộn cột phải lên đầu, giữ cột trái; thay `?q=` bằng `replace`.

### Mobile (390px)

```
┌──────────────────────────┐
│ ‹ Tất cả chủ đề          │
│ [logo 44] Spring Boot    │
│ [Vừa 1][Khó 1] · 2 câu   │
│ ▓▓▓▓▓▓░░░░ Đã ôn 1/2     │
│ ┌──────────────────────┐ │
│ │ ☰ Danh sách câu (2) ▾│ │  ← nút mở Sheet (ngăn kéo dưới) chứa
│ └──────────────────────┘ │    tìm + tab + danh sách như cột trái
│ Câu 1/2 [Vừa] [💡]       │
│ [○ Đánh dấu đã ôn] [★]   │
│ Vì sao nên tiêm phụ      │
│ thuộc qua constructor…   │
│ [💡 Xem gợi ý]           │
│ [👁 Xem đáp án mẫu]      │
│ ┌ ✦ Tự trả lời … ──────┐ │
│ └──────────────────────┘ │
│ [‹ Trước]     [Tiếp ›]   │  ← cao 44px
└──────────────────────────┘
```

### Trạng thái

| Trạng thái | Hiển thị |
|---|---|
| Đang tải | skeleton thẻ đầu trang + 5 hàng cột trái + khối câu bên phải |
| Chủ đề không còn | khối giữa trang `topicGone` + nút `backToTopics` |
| Lọc không còn câu (vd. “Chưa ôn” khi đã ôn hết) | cột trái: dòng muted “Không có câu nào” + nút “Xem tất cả”; cột phải giữ câu đang mở |
| Lỗi tải danh sách | khối lỗi + Thử lại trong cột trái; cột phải trống |
| Khách | không có tab “Chưa ôn”, không tiến độ, không nút đánh dấu/lưu; vùng gợi ý/đáp án/AI hiện khối khóa “Đăng nhập để xem gợi ý…” như hiện có |
| Hết lượt AI / AI lỗi | như hiện có |

## 3. `/interview/:id` (link cũ)

Giữ nguyên trang hiện có; thêm trên cùng: `Ôn phỏng vấn › [logo 20] Spring Boot` (link `/interview/topics/<topicId>?q=<id>`). Thân câu dùng chung component với cột phải ở mục 2 (không có nút Trước/Tiếp).

## 4. `/interview/questions`

Danh sách phẳng hiện có (bộ lọc chủ đề/cấp độ/từ khóa/đã lưu/đã ôn), đổi tiêu đề thành “Tất cả câu hỏi” + link `‹ Tất cả chủ đề`; thẻ thêm ô logo chủ đề 32px cạnh chip chủ đề.
