# Dữ liệu CV thật — Kaggle

## Nguồn

| Mục | Nội dung |
|---|---|
| File | `Resume_small.csv` (UTF-8 có BOM), 100 dòng, 2 cột: `Resume` (nội dung CV), `Category` (nhãn nghề) |
| Nguồn | Kaggle — **nhóm tự điền đúng đường link trang dataset đã tải và ngày tải** vào đây và vào báo cáo |
| Ghi chú nguồn gốc | 23 nhãn nghề trong file trùng với bộ "Resume Dataset" trên Kaggle (24 nghề, CV thu thập từ trang livecareer.com, ~2.400 CV). File này là bản rút gọn của bộ đó |
| Giấy phép | Kiểm tra mục *License* trên trang Kaggle trước khi đưa file vào báo cáo/nộp kèm mã nguồn |
| Ngôn ngữ | Tiếng Anh (hệ thống dùng model embedding đa ngôn ngữ nên vẫn so được với tin tuyển dụng tiếng Việt) |

## Đặc điểm cần nêu trong báo cáo (đã kiểm tra trên file)

- **Số mẫu theo nhãn:** BUSINESS-DEVELOPMENT 8, CHEF 7, ADVOCATE 6, CONSULTANT 6, INFORMATION-TECHNOLOGY 6,
  TEACHER 5, CONSTRUCTION 5, BANKING 5, SALES 5, AVIATION 5, DESIGNER 4, HEALTHCARE 4, ARTS 4, HR 4,
  ACCOUNTANT 4, PUBLIC-RELATIONS 4, FITNESS 4, AGRICULTURE 3, APPAREL 3, DIGITAL-MEDIA 2, AUTOMOBILE 2,
  ENGINEERING 2, FINANCE 2. Không có nhãn BPO.
- **CV bị cắt ngắn:** 99/100 CV bị cắt đúng 2.000 ký tự (CV còn lại dài 1.483 ký tự), nên phần cuối CV
  thường bị mất: chỉ 4/100 CV còn tiêu đề "Education". Điểm chấm CV vì vậy thấp hơn CV đầy đủ.
- **Đã ẩn thông tin liên hệ:** không CV nào có email hay số điện thoại, nên tiêu chí "thông tin liên hệ" luôn thiếu.
- **Mất xuống dòng:** CV được lưu thành 1 dòng, chỗ xuống dòng gốc thành chuỗi ≥ 3 dấu cách.
  `kaggle_dataset.restore_lines` khôi phục lại trước khi phân tích.
- **Nhãn nhiễu:** nhãn là chuyên mục trang web nơi CV được thu thập, không phải nghề thật của từng người.
  Ví dụ: nhóm AVIATION có CV "Java Intern", nhóm ARTS có "Senior Network Security Engineer",
  nhóm APPAREL có "Owner/Attorney and Mediator". Mọi kết quả đánh giá dùng nhãn này đều bị ảnh hưởng.

## Ánh xạ nhãn Kaggle → ngành của hệ thống

Định nghĩa trong `matching_service/kaggle_dataset.py` (`CATEGORY_TO_INDUSTRY`).

| Ngành hệ thống | Nhãn Kaggle | Số CV |
|---|---|---|
| Công nghệ thông tin | INFORMATION-TECHNOLOGY | 6 |
| Marketing – Truyền thông | DIGITAL-MEDIA, PUBLIC-RELATIONS | 6 |
| Kinh doanh – Bán hàng | SALES, BUSINESS-DEVELOPMENT | 13 |
| Kế toán – Tài chính – Ngân hàng | ACCOUNTANT, FINANCE, BANKING | 11 |
| Nhân sự – Hành chính | HR | 4 |
| Chăm sóc khách hàng | BPO | 0 |
| Thiết kế – Sáng tạo | DESIGNER, ARTS | 8 |
| Sản xuất – Kỹ thuật | ENGINEERING, AUTOMOBILE, CONSTRUCTION | 9 |
| Giáo dục – Đào tạo | TEACHER | 5 |
| Y tế – Dược | HEALTHCARE | 4 |
| Nhà hàng – Khách sạn – Du lịch | CHEF | 7 |
| Ngành khác | ADVOCATE, AGRICULTURE, APPAREL, AVIATION, CONSULTANT, FITNESS | 27 |

## Cách dùng

```bash
cd matching_service
python seed_data.py                                          # danh mục kỹ năng + tin tuyển dụng mẫu
python import_kaggle_resumes.py ../data/kaggle/Resume_small.csv
python evaluate_kaggle.py ../data/kaggle/Resume_small.csv --details ketqua_kaggle.csv
python import_kaggle_resumes.py --delete                     # gỡ toàn bộ CV Kaggle khỏi hệ thống
```

Mỗi CV được gắn với một tài khoản ứng viên ẩn danh (`kaggle.cv0001@dataset.invalid`, tên hiển thị
"Ứng viên Kaggle #001"), không đăng nhập được. Các CV này vào kho hồ sơ để nhà tuyển dụng thấy trong
"Ứng viên AI gợi ý" (chỉ hiện tên ẩn danh và nhãn ngành, không hiện nội dung liên hệ).

Muốn dùng bộ đầy đủ (~2.400 CV, không bị cắt 2.000 ký tự): tải `Resume.csv` trên Kaggle, đặt vào thư mục này,
chạy lại hai lệnh trên với tên file mới. Script tự nhận cột `Resume_str` của bản đầy đủ.

## Kết quả đã đo (bộ 100 CV này)

Các số dưới đây không phụ thuộc model embedding nên đã chạy được trong môi trường phát triển.

**1. Nhận diện kỹ năng.** Chạy thử lần đầu, nhiều kỹ năng phổ biến trong CV tiếng Anh không được nhận ra
(patient care, food safety, payroll, business development, C#...). Ngoài ra, chữ "content" đứng một mình bị
nhận nhầm thành Content Marketing (VD "fabric content"). Đã bổ sung 18 kỹ năng và các cách viết tiếng Anh,
đồng thời sửa lỗi nhận nhầm:

| | Trước | Sau |
|---|---|---|
| Số kỹ năng nhận diện trung bình / CV | 3,12 | 4,89 |
| CV không nhận ra kỹ năng nào | 4 | 2 |

Lưu ý: số "Sau" được đo trên chính 100 CV dùng để bổ sung từ điển nên **lạc quan**. Cần đo lại trên CV
chưa dùng khi bổ sung (VD phần còn lại của bộ đầy đủ).

**2. Chấm điểm CV** (quy tắc `rules-v2`): trung bình 40,9/100 (thấp nhất 16, trung vị 42, cao nhất 67).
Trước khi khôi phục xuống dòng và nhận tiêu đề "Highlights / Core Qualifications", trung bình chỉ 25,0.
Điểm thấp chủ yếu do dữ liệu (bị cắt 2.000 ký tự, đã xoá liên hệ), không nên so trực tiếp với CV người dùng tải lên.

**3. Gợi ý việc làm đúng ngành (UC-03).** 73 CV có nhãn thuộc một ngành cụ thể (bỏ 27 CV "Ngành khác"), xếp hạng 17 tin đang tuyển
(tin mẫu tự viết, 12 ngành; CNTT có 6 tin, các ngành khác 1 tin):

| Cách xếp hạng | Hit@1 | Hit@3 |
|---|---|---|
| Ngẫu nhiên (tính theo xác suất) | 8,3% | 22,4% |
| Chỉ kỹ năng | 27,8% | 48,5% |
| Chỉ ngữ nghĩa | *chạy trên máy có model thật* | |
| Hệ thống 70% ngữ nghĩa + 30% kỹ năng | *chạy trên máy có model thật* | |

Hai dòng cuối phải chạy `evaluate_kaggle.py` sau khi nạp CV bằng model thật
(`paraphrase-multilingual-MiniLM-L12-v2`). Môi trường phát triển không tải được model nên không có số liệu.
Nhận xét từ kết quả chỉ kỹ năng: CV đầu bếp (CHEF) không khớp tin "Lễ tân khách sạn" và CV xây dựng
không khớp tin "Kỹ sư QA/QC" — cùng ngành nhưng khác vị trí. Cần thêm tin thật cho mỗi ngành (crawl) để đánh giá công bằng hơn.
