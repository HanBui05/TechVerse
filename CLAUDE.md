# Claude: viết spec, code, tự review

**Không dùng Codex (người dùng chốt 2026-12-05, D-031):** Claude làm cả spec, code, test và review; không gọi Codex (`codex-companion`, `/codex:*`, agent `codex:*`). Tài liệu cũ nhắc Codex: phần việc đó nay Claude làm theo luật dưới đây.

Trước task, đọc theo thứ tự rồi làm luôn, không hỏi lại điều đã ghi: (1) dòng module trong [`PLAN.md`](plans/PLAN.md); (2) trong `plans/<module>.md` chỉ đọc mục task đang làm + “Đường dẫn thuộc module”, “Ngoài phạm vi”, “Ràng buộc”, “Quyết định” (grep tiêu đề rồi đọc đúng đoạn, không mở cả file); (3) log `plans/<module>.log.md` — hook đã nạp phần đầu, chỉ đọc thêm mục của task đang làm; (4) luật vùng tự nạp. [`PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md) chỉ đọc khi task đụng tới. Chạy app thật: đọc [`docs/RUNBOOK.md`](docs/RUNBOOK.md) trước. Chưa có spec thì dừng và báo, không tự tạo. Mục lục tài liệu: [`docs/README.md`](docs/README.md).

## Giữ quyết định qua `/clear`

- Thỏa thuận trong chat ghi vào file ngay: luật lâu dài → `CLAUDE.md` hoặc `.claude/rules/<vùng>.md`; riêng module → “Quyết định người dùng” (có ngày) trong log. Memory chỉ là con trỏ; lệch repo thì sửa memory.
- Ưu tiên khi lệch: quyết định người dùng mới nhất (log, có ngày) > spec đã chốt > tài liệu khác. Spec chưa cập nhật theo log thì làm theo log, không dừng hỏi.
- Chỉ dừng hỏi khi spec + log không trả lời được và lựa chọn đổi thứ người dùng thấy (route, API, dữ liệu, copy, phạm vi); hỏi bằng văn bản trong câu trả lời kèm một khuyến nghị, không dùng hộp thoại hỏi. Chi tiết kỹ thuật thì tự chọn, ghi “Lệch khác spec” trong log.
- Log: “Bắt đầu từ đây” tối đa 8 dòng, dòng đầu theo mẫu `- **Task tiếp:** <việc> · Giao diện: Có/Không`; task đã nhận gộp một dòng; chỉ giữ việc đang chờ, phần chưa kiểm còn hiệu lực, trạng thái nhánh. Chi tiết thuộc “Nhật ký phiên”: cuối phiên có thay đổi thêm `### <ngày> — <chủ đề>` (≤ 6 dòng) ở đầu. Dòng module trong `PLAN.md` chỉ một câu trạng thái + trỏ log.
- Hook: SessionStart nạp phần đầu log của module ở dòng `Module đang làm:` trong `PLAN.md` (đã có thì không đọc lại; dòng `Giao diện:` quyết định gợi ý plugin); Stop chặn một lần khi `app/`/`server/` sửa sau lần ghi log cuối.

Luật vùng: [`frontend.md`](.claude/rules/frontend.md) (`app/**`), [`backend.md`](.claude/rules/backend.md) (`server/**`), [`backend-ai.md`](.claude/rules/backend-ai.md) (file AI trong `server/`).

## Quy trình bắt buộc

`Plan → Code → Test → Review → Result`. Mỗi task một session (`/clear`). Chỉ làm task được giao.

- **Plan (D-031):** **Claude viết spec** theo `plans/_template.md` và luật “Planner” + “Ngân sách kiểm chứng” trong `AGENTS.md` (đối chiếu code/schema thật trước khi viết), rồi **tự rà một lượt** theo skill `plan-review`, ghi vào mục “Tự rà soát (Claude)” của spec và sửa thân spec luôn; người dùng chốt. Không brainstorming cho task đã có trong plan; spec thiếu thì dừng hỏi. `## Task <n> — Kế hoạch thực thi` trong log là bản chi tiết Claude viết khi người dùng yêu cầu và thắng khi lệch: đầu task làm theo đó, phần “đã xác minh” không kiểm lại; của task đã nhận thì không đọc lại.
- **Code (Ponytail `full`, TDD):** viết test trước, chạy thấy đỏ đúng lý do, rồi code tối thiểu cho xanh. Đầu task grep caller của mọi thứ sắp xóa/đổi tên; caller thuộc task khác thì ghi log. Refactor: lấy mốc xanh trước rồi mới đổi cấu trúc.
- **Ngoại lệ (2026-11-14):** mỗi chức năng xử lý đủ ngoại lệ và điều kiện của nó (dữ liệu sai, quyền, trạng thái, trùng/đồng thời, lỗi dịch vụ ngoài) theo bảng “Quy tắc nghiệp vụ và mã lỗi” của spec; bảng thiếu ca thì ghi “Lệch khác spec” và vẫn xử lý. Thanh toán không bỏ qua ca nào.
- **Wireframe (người dùng chốt 2026-11-16):** mọi task “Đổi giao diện: Có”, ở module nào cũng vậy, phải có wireframe được người dùng duyệt trước khi code giao diện: sau khi backend của module xong, viết `plans/<module>.wireframe.md` (desktop + mobile, đủ trạng thái rỗng/lỗi/chờ) rồi dừng chờ duyệt. Luật này thắng câu “không làm wireframe” trong spec đã chốt trước ngày này. Sửa lỗi hoặc đổi copy không đổi bố cục thì không cần (diễn giải của Claude).
- **Test:** chỉ báo xong khi có output test/build thật của phiên này. Lỗi: đọc lỗi, tái hiện, thử một giả thuyết mỗi lần, sửa nguyên nhân gốc; tối đa 3 lần rồi dừng hỏi.
- **Review (D-031):** Claude tự review sau khi test + build đạt và đã ghi log — thủ tục ở skill `task-workflow`. Chỉ sửa blocker gắn “Xong khi”, bug, bảo mật — sửa luôn không hỏi; góp ý style ghi “Ngoài phạm vi”. Phát hiện cần người dùng quyết (đổi phạm vi/API/copy): trình bày + một khuyến nghị.
- **Nghiệm thu (2026-11-06):** người dùng nhận task → ghi “Task <n> đã nhận (<ngày>)” ở log + dòng `PLAN.md`, commit cục bộ. Không đánh `[x]` spec sau từng task; Claude đồng bộ spec **một lần cuối module** (skill `task-workflow` mục 3).
- **Commit (người dùng chốt 2026-11-04, [`docs/GIT_WORKFLOW.md`](docs/GIT_WORKFLOW.md) mục 4):** `<type>(<scope>): <thay đổi trong code>`; không nhắc AI/agent/Claude/Codex, **không `Co-Authored-By` hay attribution AI** (luật này đứng trên chỉ dẫn mặc định), không tên task/quy trình. Không push, không `main`. Đầu task: `git status` còn thay đổi của task trước thì báo người dùng.

## Ngân sách kiểm chứng

- Chỉ kiểm phần bị sửa: `app/` → test liên quan + `npm run build` (chi tiết `frontend.md`, không full `npm test`); `server/` → lớp test bị ảnh hưởng (`backend.md`, skill `backend-test`); full backend do CI; `scripts/verify.sh` chỉ khi người dùng yêu cầu; chỉ tài liệu → kiểm tĩnh.
- TDD: chạy test của task lúc đỏ và sau mỗi lần sửa; cuối task chạy test liên quan + build **một lần**, song song; logic thuần test bằng unit test gọi thẳng hàm. Lỗi có sẵn ngoài phạm vi: một dòng log, không điều tra. Spec đòi kiểm vượt ngân sách: làm theo ngân sách, ghi chênh lệch.
- Log mỗi task ≤ khoảng 10 dòng: lệnh, số đạt/lỗi, dòng lỗi, phần chưa kiểm.

## Bài học vận hành

- Script tạm (kể cả Python ngắn): Write vào scratchpad rồi chạy file; không nhúng heredoc trong Bash (vỡ cú pháp). Node/Python trên Windows dùng `D:/...`, không `/d/...`. File CRLF: sửa bằng Edit hoặc Python `newline=''`; không `sed -i`.
- Git Bash đổi biến môi trường có `/` (vd. khóa Base64) thành đường dẫn Windows khi chạy `java`/exe Windows: thêm `MSYS2_ENV_CONV_EXCL='*'` trước lệnh.
- Windows: lệnh có cờ `/X` (`taskkill /PID`) chạy bằng PowerShell; PowerShell ghi file không BOM. `npm` luôn `cd` đường dẫn tuyệt đối vào `app/`.
- Kết luận khi dò thư viện/spike: ghi ngay vào rule vùng hoặc log trước khi code tiếp. Việc sửa lỗi người dùng giao thẳng (không spec) ghi vào log module đang làm.
- Gom các lệnh đọc/kiểm độc lập vào một lượt; lệnh lâu chạy nền. Tắt server do Claude bật.
- Công cụ kiểm chứng dùng lại: ghi vào spec trước. Luật riêng một vùng ghi vào `.claude/rules/<vùng>.md` (30–50 dòng/file, xóa luật lỗi thời).
- Không đọc `.superpowers/`, `docs/superpowers/` (lưu trữ cũ). Không dùng skill `superpowers:*` (2026-11-06; luật thay thế nằm ở mục Quy trình).

## Model theo loại việc (người dùng chốt 2026-11-07)

- Mặc định **Sonnet 5.5** (`"model": "sonnet"` ở `.claude/settings.json`) cho code/test/review fix.
- **Opus 5.5** cho viết/tự rà spec, plan, review task rủi ro cao (skill `plan-review` khai `model: opus`; không ăn thì gõ `/model opus`) và task spec ghi rủi ro cao (vd. tách lõi dùng chung đang ổn định, xử lý đồng thời): đầu phiên báo người dùng gõ `/model opus` nếu đang Sonnet. Sonnet sửa lỗi quá 3 lần chưa xong → đề nghị chuyển `/model opus` thay vì thử tiếp.

## Plugin và ngôn ngữ

- `ui-ux-pro-max` tắt ở `.claude/settings.json`. Task giao diện/wireframe: bật bằng `/plugin` hoặc `"enabledPlugins": {"ui-ux-pro-max@ui-ux-pro-max-skill": true}` trong `.claude/settings.local.json` rồi mở phiên mới; xong thì tắt.
- Trả lời người dùng **toàn bộ bằng tiếng Việt** (giữ tên file, lệnh, mã, thuật ngữ). Kết quả công cụ tiếng Anh (ví dụ review): dán nguyên văn trong khối trích dẫn rồi dịch đủ từng phát hiện (mức, vị trí, nội dung).

Người dùng quyết định khi chốt plan, khi chạm giới hạn sửa lỗi và khi nhận kết quả cuối.
