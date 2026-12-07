# Các lỗi đã sửa và phần đã bổ sung

## 🔴 Lỗi nghiêm trọng

| # | Lỗi ở bản cũ | Cách sửa | File |
|---|---|---|---|
| 1 | Express 4 không bắt lỗi trong route `async`: password là số, login thiếu mật khẩu, id sai định dạng... đều làm **sập cả server** | Nâng lên Express 5 (tự chuyển lỗi async tới error handler), kiểm tra kiểu dữ liệu đầu vào, error handler trả lỗi tiếng Việt thay vì 500, map lỗi PostgreSQL (22P02, 23505...) | `backend/src/app.js`, `utils/http.js`, `routes/*.js` |
| 2 | asyncpg không biết kiểu `vector` → mọi lệnh ghi embedding (`seed_data.py`, `/cv/upload`) lỗi `expected str, got list` | Đăng ký codec pgvector cho mọi kết nối (`register_vector`), thêm `pgvector` vào requirements | `matching_service/db.py` |
| 3 | `extract_skills` không nhận "Machine Learning", "REST API", "ReactJS", "NodeJS", "Postgres"...; bảng đồng nghĩa không có tác dụng | So khớp theo mọi cách viết của kỹ năng (tên chuẩn, bỏ gạch ngang, alias, tiếng Việt như "học máy"), ranh giới từ an toàn cho `node.js`, `c++`; bỏ alias dễ nhầm như "ts" (Tiến sĩ) | `matching_service/embedding_service.py` |
| 4 | Thiếu `JWT_SECRET` chỉ lộ ra khi có người đăng nhập (và làm sập server) | Kiểm tra cấu hình ngay khi khởi động, báo lỗi rõ ràng | `backend/src/config.js` |

## 🟠 Phương pháp (ảnh hưởng chương thực nghiệm)

| # | Lỗi ở bản cũ | Cách sửa | File |
|---|---|---|---|
| 5 | Model chỉ đọc 128 token đầu → embedding CV gần như chỉ gồm tên + liên hệ | Chia văn bản thành các đoạn ≤ 126 token (đếm bằng tokenizer thật), embed từng đoạn, trung bình có trọng số rồi chuẩn hoá | `embedding_service.py` (`chunk_text`, `embed_text`) |
| 6 | Bản demo và API chấm điểm bằng 2 cách khác nhau; bản dự phòng gán cứng `clarity=12`, `ats_format=12` | Một module chấm điểm duy nhất `cv_scoring.py` dùng chung; LLM là tuỳ chọn, kết quả được kiểm tra/kẹp 0–20; lưu `model_version` | `cv_scoring.py`, `demo_app.py`, `cv_ingestion_service.py` |
| 7 | Regex SĐT bắt nhầm "2019 - 2021" → CV nào cũng "có SĐT", dòng kinh nghiệm có năm bị loại khỏi phần đếm số liệu | Regex SĐT mới (số VN/quốc tế/có mã vùng); loại ngày tháng trước khi đếm số liệu; so khớp ngữ cảnh theo nguyên từ ("ty" không còn khớp trong "công ty") | `cv_scoring.py` |
| 8 | UC-07 chỉ dùng điểm ngữ nghĩa, trả trùng 1 ứng viên nhiều lần, gồm cả tài khoản bị khoá | Cùng công thức 70/30 với UC-03, chỉ lấy CV mới nhất mỗi người, bỏ tài khoản khoá | `matching_service.py` |
| 9 | Truy vấn kỹ năng N+1 lần; HNSW + `WHERE` có thể trả thiếu kết quả | Gộp 1 truy vấn; tăng `hnsw.ef_search` trong transaction | `matching_service.py` |

## 🟡 Các phần chưa nối với nhau

| # | Lỗi ở bản cũ | Cách sửa |
|---|---|---|
| 10 | Frontend mặc định gọi cổng 8000 nhưng API AI ở 8001 | Frontend chỉ gọi backend qua `/api` (Vite proxy); backend chuyển tiếp sang dịch vụ AI |
| 11 | `user_id` của CV là UUID ngẫu nhiên → "đơn của tôi" luôn rỗng | Upload CV qua backend, `user_id` lấy từ JWT; `cvs.user_id` có khoá ngoại tới `users` |
| 12 | Link xác thực email trỏ tới trang không tồn tại | Trang `/verify-email`, token băm SHA-256, hết hạn 24h, gửi lại email |
| 13 | Nút "Ứng tuyển ngay" không làm gì | Hộp thoại ứng tuyển: chọn CV + thư giới thiệu |
| 14 | Không có API tạo/sửa tin (UC-05/06); tin mới mặc định `open` nên bỏ qua bước duyệt | CRUD tin tuyển dụng, tin mới/sửa luôn "chờ duyệt", tự sinh embedding (tiêu đề + mô tả) |
| 15 | Ngưỡng Admin cấu hình (UC-11) không được dùng | Backend đọc `system_config` làm ngưỡng mặc định cho UC-03 và UC-07 |
| 16 | 2 file schema tách rời, thiếu khoá ngoại | Gộp thành `db/schema.sql`, docker compose tự chạy; thêm ràng buộc CHECK, index |

## 🔒 Bảo mật

| # | Lỗi ở bản cũ | Cách sửa |
|---|---|---|
| 17 | matching_service không xác thực, CORS `*` | Bắt buộc header `X-Internal-Key`, bỏ CORS, chỉ lắng nghe 127.0.0.1 |
| 18 | Ứng tuyển bằng CV của người khác (IDOR) | Kiểm tra CV thuộc người đang đăng nhập; mỗi ứng viên chỉ nộp 1 lần/tin |
| 19 | Tài khoản bị khoá vẫn dùng token cũ thêm 7 ngày | Middleware đọc trạng thái từ DB ở mỗi request |
| 20 | Threshold `undefined`/`"abc"` lọt qua kiểm tra | Kiểm tra kiểu số và khoảng 0–1 |
| 21 | Từ khoá cấm "nam từ" gắn cờ nhầm "Việt Nam từ 2015" | Mẫu có ngữ cảnh + ranh giới chữ Unicode, kèm lý do và trích đoạn; có unit test |
| 22 | Không giới hạn số lần đăng nhập/đăng ký; dò được email tồn tại qua thời gian phản hồi | Rate limit, so sánh với hash giả khi email không tồn tại, thông báo gửi lại email chung chung |
| 23 | Ứng viên chưa nộp đơn bị lộ thông tin liên hệ cho nhà tuyển dụng | "Ứng viên AI gợi ý" chỉ hiện tên/giới thiệu; liên hệ chỉ hiện khi đã nộp đơn |

## Lỗi nhỏ

| # | Lỗi ở bản cũ | Cách sửa |
|---|---|---|
| 24 | `crawl_jds.py` ghép URL sai; 1 trang lỗi dừng cả phiên | `urljoin`, bắt lỗi từng trang, kiểm tra robots.txt, bỏ URL trùng |
| 25 | Embedding/LLM chạy đồng bộ, chặn server; giữ kết nối DB khi chờ LLM | Chạy trong threadpool, không giữ kết nối khi chờ; ghi DB trong 1 transaction |
| 26 | DOCX bỏ qua nội dung trong bảng; file hỏng/đổi đuôi gây lỗi 500 | Đọc cả bảng (bỏ ô gộp trùng), kiểm tra chữ ký file, lỗi thân thiện (422) |
| 27 | `seed_data.py` chạy lại bị nhân đôi dữ liệu | Seed idempotent |
| 28 | Tên file CV tiếng Việt bị lỗi font khi upload | Giải mã lại tên file UTF-8 |
| 29 | Zip chứa `__pycache__`; Tailwind cài nhưng dùng CDN | Thêm `.gitignore`; Tailwind build thật |

## Bản cập nhật: lỗi đăng ký/đăng nhập + việc làm đa ngành nghề

| # | Vấn đề | Cách sửa | File |
|---|---|---|---|
| 30 | **Đăng ký báo lỗi, đăng nhập tài khoản demo không được** khi DB được tạo từ phiên bản trước: Docker chỉ chạy `schema.sql` ở lần đầu (volume trống) nên bảng cũ thiếu cột `verify_token_hash`... → đăng ký lỗi 500, `seed_data.py` dừng giữa chừng nên không có tài khoản demo | `schema.sql` chạy lại được nhiều lần và tự nâng cấp DB cũ (`ADD COLUMN IF NOT EXISTS`...); lệnh `npm run db:init` / `npm run db:reset -- --yes` không cần psql; backend và `seed_data.py` kiểm tra cấu trúc DB khi khởi động và in hướng dẫn tiếng Việt thay vì lỗi 500 | `db/schema.sql`, `backend/scripts/db.js`, `services/schemaCheck.js`, `utils/dbErrors.js`, `seed_data.py` |
| 31 | Lỗi kết nối DB (sai mật khẩu do PostgreSQL khác chiếm cổng 5432, chưa bật DB, thiếu pgvector) chỉ in mã lỗi khó hiểu | Thông báo nguyên nhân + cách xử lý cụ thể | `backend/src/utils/dbErrors.js`, `server.js` |
| 32 | Giới hạn đăng nhập đếm cả lần đăng nhập đúng nhưng chưa xác thực email → người dùng bị chặn 15 phút | Chỉ đếm lần sai mật khẩu (401) | `routes/auth.js` |
| 33 | Hệ thống chỉ có việc làm CNTT | Bảng `industries` (13 ngành), `job_postings.industry_code` bắt buộc; lọc theo ngành ở trang việc làm, gợi ý AI cho CV; trang chủ "Khám phá theo ngành nghề"; Admin xem tin đang tuyển theo ngành và kỹ năng được tuyển nhiều nhất | `schema.sql`, `routes/jobs.js`, `recruiter.js`, `admin.js`, `matching_service.py`, frontend |
| 34 | Danh mục kỹ năng và bộ chấm điểm CV chỉ hiểu thuật ngữ CNTT | 87 kỹ năng nhiều ngành + từ đồng nghĩa tiếng Việt (hạch toán, khai thuế, CSKH, XNK, QA/QC...); động từ hành động và ngữ cảnh số liệu của các ngành khác (doanh số, hợp đồng, học viên, bệnh nhân...) | `embedding_service.py`, `cv_scoring.py`, `seed_data.py` |

## Bản cập nhật: dữ liệu CV thật từ Kaggle

| # | Nội dung | File |
|---|---|---|
| 35 | Nạp 100 CV thật (Kaggle, 23 nhãn nghề) vào kho hồ sơ qua đúng pipeline UC-02; tài khoản ẩn danh, chạy lại không trùng, gỡ được bằng `--delete` | `data/kaggle/`, `kaggle_dataset.py`, `import_kaggle_resumes.py`, `cv_ingestion_service.ingest_text` |
| 36 | Chạy trên dữ liệu thật lộ ra lỗi: CV Kaggle mất xuống dòng nên mọi CV 0 điểm cấu trúc; "Highlights / Core Qualifications" không được nhận là mục kỹ năng; chữ "content" đứng một mình bị nhận nhầm là Content Marketing; thiếu nhiều kỹ năng tiếng Anh ngoài CNTT | `kaggle_dataset.restore_lines`, `cv_scoring.py`, `embedding_service.py`, `seed_data.py` (+18 kỹ năng) |
| 37 | Script thực nghiệm Hit@1 / Hit@3 "gợi ý đúng ngành" so với mốc ngẫu nhiên, xử lý công bằng các tin bằng điểm | `evaluate_kaggle.py` |

## Phần mới: website hoàn chỉnh

- **Trang công khai**: trang chủ, tìm kiếm/lọc việc làm (từ khoá, ngành nghề, địa điểm, kỹ năng, phân trang), chi tiết việc làm.
- **Tài khoản**: đăng ký (ứng viên / doanh nghiệp có mã số thuế), đăng nhập ngay không cần xác thực email, hồ sơ tài khoản.
- **Ứng viên**: kéo thả CV, trang phân tích 5 tiêu chí (điểm mạnh, gợi ý, kỹ năng, văn bản trích xuất),
  việc làm phù hợp (lọc ngưỡng/địa điểm, kỹ năng khớp/thiếu), ứng tuyển, theo dõi và rút đơn.
- **Nhà tuyển dụng**: quản lý tin, đăng/sửa tin với bộ chọn kỹ năng và "gợi ý kỹ năng từ mô tả",
  hồ sơ ứng tuyển (xem CV, đổi trạng thái), AI gợi ý ứng viên.
- **Quản trị**: tổng quan + biểu đồ 14 ngày, duyệt/từ chối tin có gắn cờ, xác minh doanh nghiệp, khoá tài khoản,
  cấu hình ngưỡng matching.

## Đã kiểm thử

- `pytest` (39 test) và `npm test` (5 test) đều pass.
- Chạy thật với PostgreSQL 16 + pgvector: seed, matching 2 chiều, 61 kịch bản API (gồm các ca từng làm sập server,
  lọc theo ngành, tin thiếu/sai ngành, gợi ý kỹ năng ngoài CNTT).
- Nâng cấp một DB tạo bằng schema cũ bằng `npm run db:init` (chạy 2 lần liên tiếp không lỗi), sau đó đăng ký được.
- Trình duyệt tự động bấm qua 22 bước của luồng ứng viên → nhà tuyển dụng → admin, kể cả màn hình điện thoại:
  không có lỗi console, không tràn ngang.
- Giới hạn: môi trường kiểm thử không tải được model từ Hugging Face, nên phần neural được thay bằng model giả
  lập khi chạy end-to-end; đoạn code chia nhỏ văn bản đã được kiểm tra riêng với thư viện `sentence-transformers` thật.
  Điểm phù hợp với model thật sẽ khác (thường cao hơn) so với ảnh chụp màn hình.
