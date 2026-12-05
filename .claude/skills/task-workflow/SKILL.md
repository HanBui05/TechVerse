---
name: task-workflow
description: Thủ tục cuối task trong TechVerse — Claude tự review, nhận task và commit, đồng bộ spec cuối module. Dùng khi task đã test + build đạt (chuẩn bị review), khi người dùng nhận task và khi kết thúc module.
---

# Task workflow

Chính sách ở `CLAUDE.md`. Không gọi Codex (D-031, 2026-12-05).

## 1. Tự review

1. Điều kiện: test liên quan + build đạt trong phiên này và log đã ghi lệnh + số đạt.
2. Phạm vi: diff chưa commit = task đang làm (file mới chưa track: `git add -N <file>` trước).
3. Chạy skill `code-review` mức `medium`; task spec ghi rủi ro cao (thanh toán, đồng thời, quyền, tách lõi dùng chung) thì `high`. Kèm đối chiếu thủ công từng mục “Xong khi” của task và từng dòng bảng “Quy tắc nghiệp vụ và mã lỗi”: mỗi dòng có code + test chưa.
4. Kiểm từng phát hiện trên code trước khi sửa; phát hiện sai thì bỏ, ghi một dòng lý do. Sửa blocker/bug/bảo mật luôn, chạy lại test liên quan + build, rồi review lại **chỉ phần vừa sửa** một lượt.
5. Ghi log: số phát hiện, đã sửa gì, phần bỏ kèm lý do. Còn điều cần người dùng quyết: trình bày + một khuyến nghị.

## 2. Người dùng nhận task

1. Ghi “Task <n> đã nhận (<ngày>)” vào log (“Bắt đầu từ đây”, nhật ký phiên) và dòng module ở `PLAN.md`. **Không** đánh `[x]` spec (để cuối module).
2. Commit cục bộ trên nhánh module (không push, không `main`): `git add -A && git commit -m "<type>(<scope>): <thay đổi trong code>"` — luật commit trong `CLAUDE.md`. Tài liệu plan: `docs(plans): <nội dung đổi>`. Kiểm `git status --short` trước: không có file bí mật/ảnh nguồn lớn.

## 3. Cuối module

1. Claude tự đồng bộ spec `plans/<module>.md` theo log một lần: đánh `[x]` các mục “Xong khi” log ghi đạt (mục “chưa kiểm” để `[ ]` + “(chưa kiểm — xem log)”); đưa các dòng còn hiệu lực của “Quyết định người dùng chưa có trong spec” và mọi “Lệch khác spec” vào thân spec rồi xóa dòng bảng đó trong log; task đã nhận thu còn 1–2 dòng trỏ log/commit. Không sửa “Kế hoạch thực thi” trong log.
2. Kiểm `git diff --word-diff=plain`, báo người dùng, commit `docs(plans): ...`.
3. Squash các commit của nhánh module thành một commit chỉ khi người dùng yêu cầu commit/PR cuối module.
