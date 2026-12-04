# UI Guide

Nguồn chuẩn cho mọi task có “Đổi giao diện: Có”. TechVerse dựng giao diện bằng **shadcn/ui + Tailwind CSS v4** (D-024). Màn mới chọn một mẫu trong [`javabuilder-patterns.md`](javabuilder-patterns.md) trước; chỉ thiết kế riêng khi không mẫu nào phù hợp. Chỉ lấy bố cục, tỷ lệ, công thức màu của javabuilder.online; không lấy logo, chữ, ảnh hay code.

Danh mục component, ví dụ ghép trang và điều cấm chi tiết: skill [`ui-components`](../../.claude/skills/ui-components/SKILL.md).

## Nền tảng

- Tailwind v4 cấu hình bằng CSS (`app/src/styles.css`: `@import` + `@theme inline`), **không** có `tailwind.config.js`.
- shadcn style `new-york`, base Radix (gói hợp nhất `radix-ui`), icon `lucide-react`, primitive ở `app/src/components/ui/`, alias `@/*` → `src/*`.
- Ghép class bằng `cn` (gói `cn`, thay `clsx` + `tailwind-merge`).
- Thêm primitive: `npx shadcn@latest add <tên>` trong `app/`, **chỉ khi có trang dùng**. Sau khi add, gỡ mọi khối `:root`/`.dark` CLI tự chèn vào `styles.css` và đưa token vào `tokens.css`.
- Từ `article-flow` Task 2c (2026-11-04): nạp đủ theme + preflight + utilities; CSS legacy đã xóa, không viết CSS trang.

## Theme và token

- Tối là mặc định (không có thuộc tính); sáng là `data-theme='light'` trên `<html>`, lưu localStorage `techverse-theme`. **Không dùng class `.dark`.** Biến thể `dark:` của Tailwind đã khai báo theo `:root:not([data-theme='light'])`.
- Mọi giá trị màu nằm trong `app/src/styles/tokens.css`; component/trang chỉ dùng utility theo token (`bg-card`, `text-muted-foreground`, `border-border`, `bg-tone-blue-bg`…). Không viết hex/rgb/hsl, không `text-white`/`bg-black`.
- Token shadcn là nguồn chuẩn: `background`, `foreground`, `card`, `popover`, `primary` (`#0056d2`, D-010), `secondary`, `muted`, `muted-foreground`, `accent`, `destructive`, `border`, `input`, `ring`, `sidebar-*`. Bổ sung: `accent-text` (chữ/icon/link nhấn), `primary-soft`, `primary-soft-border`, `success`, `warning`, `info`, `violet`, `rose`, `scrim` (nền phủ dialog/sheet), `code-*`.
- Phân tầng bề mặt xen kẽ rõ nét (theo `javabuilder.online` và chốt 2026-12-04): Light trắng `#ffffff` + cam nhẹ `#fff7ed` xen kẽ xám sáng `#f7f7f9` (`--primary`/`--accent-text` `#c2410c`); Dark đen than `#0b0b0e` xen kẽ xám trung tính `#16161a` (`--accent-text` `#fb923c`).
- Chuyển động tinh tế (`prefers-reduced-motion` tắt hoàn toàn): chuyển cảnh trang `.tv-page-enter` (240ms), icon nền hero bồng bềnh nhẹ `.tv-float`, hover mượt ở card/nút. Không `blur-3xl` neon, không bóng nhựa `inset`, không mockup giả.
- `--muted` là **nền** (theo shadcn), chữ phụ dùng `muted-foreground`.
- Token cũ (`--bg`, `--surface`, `--surface-2`, `--text`, `--on-primary`) chỉ là alias tới token shadcn để CSS legacy chạy tiếp; code mới không dùng.
- Font: Inter duy nhất (D-014). Bán kính chuẩn `--radius` .625rem.
- Test `app/src/styles/tokens.test.ts` đo tương phản từ token thật; đổi token phải giữ test xanh (≥ 4.5:1).

## Badge `tone`

Tám tone: `blue`, `green`, `purple`, `amber`, `rose`, `sky`, `cyan`, `slate`. Tối: nền bậc 900 ở 25%, chữ bậc 300, viền 300 ở 30%. Sáng: nền 100, chữ 700 (green/amber 800), viền 200.

- Kỷ luật màu Badge: mặc định các hashtag/tag phụ, chip lọc chưa chọn, số đếm dùng màu trung tính (`variant="secondary"` hoặc `variant="outline"`). Mỗi card giữ tối đa **1** badge màu nhẹ cho danh mục hoặc cấp độ; màu nổi dành cho trạng thái ngữ nghĩa (`statusTone`).
- Chủ đề/danh mục: `toneFor(tên)` trong `@/lib/utils` khi cần 1 điểm nhấn cố định (không rải cầu vồng lên mọi tag).
- Trạng thái: `statusTone(mã)` — xanh lá đã xong/duyệt, hổ phách chờ, sky yêu cầu sửa, hồng từ chối/gỡ/đình chỉ, slate trung tính.

## Kích thước và thang chữ

| Thành phần | Quy định | Utility |
|---|---|---|
| Vùng nội dung | tối đa 1280px, lề ngang 24–32px | `mx-auto max-w-7xl px-6 lg:px-8` |
| Khoảng cách khối | 24px (trang app) / 32px (lưới lớn) | `gap-6` / `gap-8` |
| Card lớn / card trong lưới | bo 18px / 10px | `rounded-2xl` / `rounded-lg` |
| Control | cao 36px; màn cảm ứng vùng bấm ≥ 44px | mặc định shadcn; Button đã có `pointer-coarse:min-h-11 min-w-11` |
| Sidebar | 256px; mobile Sheet 320px | shadcn `sidebar` |

| Vai trò | Cỡ/dòng · đậm | Utility |
|---|---|---|
| H1 hero | 48/48 · 700 | `text-5xl font-bold` |
| H1 bài viết | 30/37.5 · 700 | `text-3xl font-bold` |
| H1 trang app | 24/32 · 700 | `text-2xl font-bold` |
| H2 | 20 · 700 | `text-xl font-bold` |
| Tiêu đề card lưới | 16 · 700, tối đa 2 dòng | `text-base font-bold line-clamp-2` |
| Tiêu đề khối | 14 · 600 | `text-sm font-semibold` |
| Nội dung, ô nhập | 14 · 400 | `text-sm` |
| Meta | 12 · 400, muted | `text-xs text-muted-foreground` |
| Nhãn trường | 11 · 600, in hoa, giãn .05em | `text-[11px] font-semibold uppercase tracking-[.05em]` |

## Phong cách

- **Phẳng, sắc nét, không hiệu ứng kiểu AI template:** không dùng `blur-3xl`, không gradient trên Card/Button/Banner/Progress, không `shadow-[inset_...]`, không bóng màu neon, không `backdrop-blur` trên nút/cover, không `hover:-translate-y-*`, không staggered `animationDelay` trên lưới, không `animate-ping`, không mockup dữ liệu giả. Nút chính `primary` màu đặc phẳng; Card phân tầng bằng nền bề mặt và viền `1px` (`shadow-2xs` nhẹ ở Light).
- Chỉ dùng icon `<Sparkles>` cho các tính năng AI thật (AI viết bài/khóa/bài tập/phỏng vấn, Gia sư AI, AI nhận xét).
- Chưa có toast (`sonner`) — tách module sau; danh sách Admin/Moderator là hàng trong Card, không dùng Table (trừ bảng doanh thu).

## Khung trang và mẫu

- Khung: shadcn Sidebar trái thu gọn được, mobile là Sheet; ba vai trò User/Admin/Moderator ghép menu riêng ngoài primitive (`components/layout/`).
- Mẫu (chi tiết số đo ở `javabuilder-patterns.md` mục 4): đầu trang 4.1, card bộ lọc 4.2, lưới card 4.3, chi tiết hai cột 4.4, hàng trong card 4.5, hồ sơ/cài đặt hai cột 4.6, tiêu đề khu vực 4.7.

## Trạng thái bắt buộc

Mọi màn có dữ liệu phải có: đang tải (`Skeleton`), rỗng (`EmptyState`), lỗi. Xác nhận nguy hiểm dùng `AlertDialog`, không `window.confirm`/`alert`.

## Kiểm tra trước khi giao

Tương phản chữ ≥ 4.5:1; vùng bấm ≥ 44×44px trên màn cảm ứng; không chỉ dựa vào hover; icon SVG `lucide-react`, không emoji; không cuộn ngang trên mobile; có focus ring (`ring`); kiểm dark và light.
