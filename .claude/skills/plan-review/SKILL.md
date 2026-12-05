---
name: plan-review
description: Thủ tục Claude tự rà spec do chính Claude viết trong plans/<module>.md (mục "Tự rà soát (Claude)", Đề xuất ngoài spec) trước khi người dùng chốt. Dùng ngay sau khi viết xong spec, hoặc khi người dùng/PLAN.md yêu cầu rà một spec.
model: opus
---

# Tự rà spec (D-031, không dùng Codex)

- **Một lượt, sửa luôn:** đối chiếu spec với code thật rồi sửa thẳng thân spec; ghi vào mục “Tự rà soát (Claude)” mỗi điểm đã đổi theo dạng `Sai/Thiếu/Thừa — <điểm> — <bằng chứng file:dòng> — <đã sửa gì>`. Dùng Ponytail `ultra`, không brainstorming. Xong thì dừng chờ người dùng chốt.
- Đối chiếu đường dẫn, tên class/component, cột/bảng, endpoint, số lượng với code thật; không viết theo trí nhớ.
- **Bảng “Quy tắc nghiệp vụ và mã lỗi”** (luật ở `AGENTS.md`): phủ đủ dữ liệu sai, quyền, trạng thái, trùng/đồng thời, lỗi dịch vụ ngoài; mỗi dòng có test ở “Xong khi”.
- **Ranh giới task:** mỗi kiểu/cột/enum xóa hoặc đổi tên, grep caller thật; caller thuộc task sau mà task trước buộc phải sửa tạm, hoặc ràng buộc DB/test của task trước cần chức năng task sau → spec nói rõ phần nào làm sớm, lớp test nào được hỏng tới task nào.
- **Chi tiết để ngỏ:** chỗ spec nêu kết quả mà không nêu cách hoặc chi phí (gọi dịch vụ ngoài? DTO nào? field cũ còn giữ?) → chốt ngay trong spec.
- **Ngân sách kiểm chứng:** “Xong khi” đòi kiểm vượt ngân sách trong `CLAUDE.md` thì sửa về ngân sách.
- **Diễn giải chờ chốt:** chỗ Claude tự diễn giải yêu cầu người dùng (đổi thứ người dùng thấy) liệt kê riêng để người dùng chốt, kèm khuyến nghị.
- **Đề xuất ngoài spec:** tối đa ~3 ý (lợi ích, công sức, làm ngay hay tách module); không tự đưa vào thân spec, chỉ đưa khi người dùng chọn; ý không chọn ghi vào “Câu hỏi mở” của `PLAN.md`.
