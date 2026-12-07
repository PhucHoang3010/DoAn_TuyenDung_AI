# Tài liệu đồ án

| File | Nội dung |
|---|---|
| `BaoCao_DoAn_TalentMatchAI.docx` | **Báo cáo đồ án** theo mẫu Học viện Hàng không (bìa, danh sách nhóm, mục lục, danh mục bảng/hình, Mở đầu, Chương 1–5, Kết luận, Tài liệu tham khảo, Phụ lục). Khi Word hỏi cập nhật trường, chọn Yes để số trang mục lục khớp |
| `TalentMatchAI_TrinhBay_Full.pptx` | **Bộ slide đầy đủ (39 slide)** theo khung giảng viên: bìa (đề tài, GVHD, SV) → tác nhân → use case → đặc tả 15 use case (mỗi thành viên 3 use case) → kiến trúc, CSDL, AI, giao diện, thực nghiệm → Trân trọng cảm ơn; lời thoại trong Ghi chú |
| `Kich_ban_TrinhBay_Full.docx` | Kịch bản thuyết trình khớp 39 slide: ai nói, slide nào, bao lâu, lời thoại, thao tác demo, câu hỏi hội đồng |
| `Slide_TalentMatch_AI.pptx` | 21 slide thuyết trình; lời thoại từng slide nằm trong phần Ghi chú (Notes) |
| `Kich_ban_thuyet_trinh.docx` | Kịch bản ~22 phút khớp số slide: ai nói, nói gì, thao tác demo, câu hỏi hội đồng hay hỏi |
| `Phan_cong_cong_viec.docx` | Phân công 5 người: code phụ trách, việc còn phải làm + hạn, phần báo cáo, slide trình bày |
| `Phan_tich_thiet_ke_TalentMatch_AI.docx` | Tài liệu phân tích & thiết kế (chi tiết bên dưới) |

## Tài liệu phân tích & thiết kế

- `Phan_tich_thiet_ke_TalentMatch_AI.docx` — tài liệu đầy đủ: phân tích đề tài, 3 tác nhân, 15 use case,
  đặc tả, biểu đồ hoạt động/tuần tự, kiến trúc, ERD + từ điển dữ liệu, bảng truy vết
  chức năng → bảng → giao diện → API, mô hình AI, dữ liệu Kaggle, kế hoạch thực hiện.
  Mở bằng Word, bấm chuột phải vào Mục lục → Update Field để cập nhật số trang.
  Chỗ tô vàng là chỗ nhóm phải tự điền thông tin thật.
- `uml/png/` — ảnh các biểu đồ (độ phân giải cao, chèn thẳng vào báo cáo/slide).
- `uml/src/` — mã nguồn PlantUML của từng biểu đồ để sửa lại khi hệ thống thay đổi.

Vẽ lại ảnh sau khi sửa `.puml` (cần Java + Graphviz):

```bash
# tải plantuml.jar từ https://plantuml.com/download (hoặc Maven Central: net.sourceforge.plantuml)
cd docs/uml/src
java -jar plantuml.jar -tpng -Sdpi=192 -o ../png *.puml
```

Hoặc dán nội dung file `.puml` vào https://www.plantuml.com/plantuml (bỏ dòng `!include style.iuml`
và dán nội dung `style.iuml` vào chỗ đó).
