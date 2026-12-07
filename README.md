# TalentMatch AI — Hệ thống tuyển dụng tích hợp AI (mã nguồn đồ án)

Web tuyển dụng có 2 vai trò: **ứng viên** (tải CV, xem phân tích, nhận gợi ý việc làm, lập lộ trình nghề nghiệp 30 hoặc 90 ngày theo khoảng cách kỹ năng, ứng tuyển)
và **nhà tuyển dụng** (tự quản lý hồ sơ, đăng tin công khai ngay, quản lý hồ sơ ứng tuyển và dùng AI gợi ý ứng viên).

Hỗ trợ **việc làm nhiều ngành nghề** (13 ngành trong bảng `industries`: CNTT, Marketing, Kinh doanh, Kế toán – Tài chính,
Nhân sự, CSKH, Thiết kế, Logistics, Sản xuất – Kỹ thuật, Giáo dục, Y tế, Nhà hàng – Khách sạn, Ngành khác).
Mỗi tin bắt buộc chọn ngành; ứng viên lọc việc làm và gợi ý AI theo ngành; danh mục kỹ năng có 105 kỹ năng
của các ngành (VD: SEO, Facebook Ads, kế toán, MISA, khai thuế, tuyển dụng, xuất nhập khẩu, ISO 9001, điều dưỡng...).

Danh sách đầy đủ các lỗi đã sửa so với bản cũ: xem [`SUA_LOI.md`](SUA_LOI.md).
Tài liệu phân tích & thiết kế (use case, đặc tả, biểu đồ hoạt động, ERD, kế hoạch): thư mục [`docs/`](docs/README.md).
Dữ liệu CV thật (Kaggle): [`data/kaggle/README.md`](data/kaggle/README.md).

## Kiến trúc

```
Trình duyệt ──► frontend (React + Vite, :5173)
                   │  mọi request qua /api
                   ▼
                backend (Node.js + Express 5, :8000)      ← JWT, phân quyền, nghiệp vụ UC-01, 04–15
                   │  HTTP nội bộ + header X-Internal-Key
                   ▼
                matching_service (FastAPI, :8001)          ← đọc CV, chấm điểm, embedding, matching UC-02/03/07
                   │
                   ▼
                PostgreSQL 16 + pgvector (:5432)           ← db/schema.sql
```

Trình duyệt **không** gọi thẳng matching_service: `user_id` luôn lấy từ JWT đã xác thực ở backend.

```
docs/                Tài liệu phân tích & thiết kế (Word) + biểu đồ UML (PNG + PlantUML)
data/kaggle/         100 CV thật từ Kaggle + mô tả dataset
db/schema.sql        Toàn bộ schema (gộp 2 file schema cũ), docker compose tự chạy lần đầu
matching_service/    FastAPI: cv_ingestion_service, cv_scoring, embedding_service, matching_service,
                     seed_data, demo_app (Streamlit), crawl_jds, tests/,
                     kaggle_dataset + import_kaggle_resumes + evaluate_kaggle (dữ liệu thật)
backend/             Express 5: routes/{auth,jobs,skills,candidate,recruiter}.js, test/
frontend/            React 18 + React Router + Tailwind CSS
```

## Yêu cầu

- Docker (để chạy PostgreSQL + pgvector), hoặc PostgreSQL 14+ đã cài extension pgvector >= 0.5
- Node.js >= 18.17
- Python 3.10 – 3.13

## Chạy toàn bộ hệ thống (4 terminal)

### 1. Database

```bash
docker compose up -d          # lần đầu tự tạo bảng từ db/schema.sql
```

**Đã có DB từ phiên bản trước** (đăng ký báo lỗi, đăng nhập tài khoản demo không được)? Cập nhật cấu trúc DB
bằng Node, không cần psql:

```bash
cd backend
npm install
cp .env.example .env        # nếu chưa có; DATABASE_URL mặc định khớp docker compose
npm run db:init             # nâng cấp bảng, GIỮ dữ liệu (chạy nhiều lần không sao)
npm run db:reset -- --yes   # hoặc: XOÁ SẠCH rồi tạo lại (sau đó chạy lại seed_data.py, khởi động lại dịch vụ AI)
```

### 2. Matching service (AI)

```bash
cd matching_service
python -m venv .venv
source .venv/bin/activate              # Windows: .venv\Scripts\activate
pip install -r requirements.txt        # máy không GPU: xem ghi chú torch CPU trong requirements.txt
cp .env.example .env                   # Windows: copy .env.example .env  -> đặt INTERNAL_API_KEY
python seed_data.py                    # danh mục kỹ năng, tài khoản demo, JD + CV mẫu
python import_kaggle_resumes.py ../data/kaggle/Resume_small.csv   # (tuỳ chọn) nạp 100 CV thật từ Kaggle
uvicorn main:app --host 127.0.0.1 --port 8001
```

Lần chạy đầu sẽ tải model `paraphrase-multilingual-MiniLM-L12-v2` (~470 MB) từ Hugging Face.

### 3. Backend chính

```bash
cd backend
npm install
cp .env.example .env     # BẮT BUỘC đặt JWT_SECRET (>= 32 ký tự) và INTERNAL_API_KEY giống matching_service
npm run dev              # http://localhost:8000
```

Tạo chuỗi ngẫu nhiên cho JWT_SECRET: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

### 4. Frontend

```bash
cd frontend
npm install
npm run dev              # mở http://localhost:5173
```

Vite tự chuyển `/api/*` sang backend ở cổng 8000, không cần cấu hình CORS khi chạy local.

### Tài khoản demo (do `seed_data.py` tạo — chỉ dùng ở máy local)

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Nhà tuyển dụng | recruiter@demo.local | Recruiter@123 |
| Nhà tuyển dụng ngành thương mại – dịch vụ văn phòng | thuongmai@demo.local | Recruiter@123 |
| Nhà tuyển dụng ngành sản xuất – logistics | sanxuat@demo.local | Recruiter@123 |
| Nhà tuyển dụng ngành giáo dục – y tế – khách sạn | dichvu@demo.local | Recruiter@123 |
| Ứng viên (Backend) | candidate@demo.local | Candidate@123 |
| Ứng viên (Marketing) | ha.pham@demo.local | Candidate@123 |
| Ứng viên (Kế toán) | huy.do@demo.local | Candidate@123 |

Dữ liệu mẫu có 18 tin thuộc 12 ngành. Tài khoản nhà tuyển dụng đăng nhập và có thể đăng tin ngay. Khi ứng viên nộp hồ sơ, nhà tuyển dụng nhận thông báo trong ứng dụng; bấm chuông để mở tin và xem hồ sơ ứng viên. Khi đánh giá phù hợp/chưa phù hợp, nhà tuyển dụng có thể sửa thư mẫu và gửi trực tiếp vào hộp thông báo của ứng viên; trạng thái được cập nhật cùng lúc. Thư mời phỏng vấn có nút xác nhận, và phản hồi của ứng viên sẽ báo lại cho nhà tuyển dụng.

### Không đăng ký / đăng nhập được?

| Hiện tượng | Nguyên nhân | Cách xử lý |
|---|---|---|
| Backend dừng ngay, in "Cơ sở dữ liệu chưa đúng cấu trúc của phiên bản này" | DB tạo từ phiên bản trước (volume Docker cũ) | `cd backend && npm run db:init` |
| Backend in "Sai tài khoản/mật khẩu PostgreSQL" | Máy đã có PostgreSQL khác chiếm cổng 5433 | Tắt PostgreSQL đó, hoặc đổi cổng trong `docker-compose.yml` và `DATABASE_URL` |
| Backend in "Không kết nối được PostgreSQL" | Chưa bật Docker / chưa `docker compose up -d` | Bật DB rồi chạy lại backend |
| "Email hoặc mật khẩu không đúng" với tài khoản demo | Chưa chạy `python seed_data.py` (hoặc seed bị dừng giữa chừng vì DB cũ) | `npm run db:init` rồi chạy lại `seed_data.py` |
| Đăng ký báo lỗi mật khẩu | Mật khẩu phải từ 8 ký tự, có cả chữ và số | Đổi mật khẩu |
| Tải CV báo "Dịch vụ AI gặp lỗi" ngay sau `db:reset` | Dịch vụ AI còn giữ kết nối cũ | Tắt và chạy lại `uvicorn main:app ...` |

### Đăng ký tài khoản

Không cần xác thực email. Sau khi đăng ký thành công, ứng viên và nhà tuyển dụng có thể đăng nhập ngay.

## Bản demo nhanh không cần DB (Streamlit)

```bash
cd matching_service
streamlit run demo_app.py
```

Dùng chung logic chấm điểm / embedding / công thức matching với bản web, nên cùng 1 CV cho cùng kết quả.

## Kiểm thử

```bash
cd matching_service && pytest        # 39 test: trích xuất kỹ năng (nhiều ngành), chấm điểm, chia đoạn embedding, đọc file, dữ liệu Kaggle...
cd backend && npm test               # test gắn cờ nội dung tin tuyển dụng
cd matching_service && python smoke_test_matching.py   # chạy thử matching trên DB đã seed
```

## Phương pháp (để viết báo cáo)

- **Điểm CV (UC-02)**: 5 tiêu chí × 20 điểm (`cv_scoring.py`). Mặc định chấm theo quy tắc minh bạch
  (`rules-v2`, tái lập được). Đặt `LLM_API_KEY` để chấm bằng LLM; kết quả LLM được kiểm tra và kẹp về 0–20,
  lỗi thì tự quay về quy tắc. Phương pháp đã dùng được lưu ở cột `cvs.model_version`.
- **Embedding**: model chỉ đọc 128 token mỗi lần, nên CV/JD được chia thành các đoạn ≤ 126 token, embed từng
  đoạn rồi lấy trung bình có trọng số và chuẩn hoá (`embedding_service.embed_text`). JD được embed cả tiêu đề + mô tả.
- **Điểm phù hợp (UC-03, UC-07)**: `0.7 × cosine ngữ nghĩa + 0.3 × (số kỹ năng của JD có trong CV / tổng kỹ năng JD)`,
  dùng chung cho cả hai chiều. Ngưỡng mặc định được lưu trong cấu hình hệ thống, người dùng có thể chọn ngưỡng khác khi xem.

## Dataset — PHẢI đọc trước khi viết chương thực nghiệm

**`seed_data.py` chứa dữ liệu TỔNG HỢP TỰ VIẾT, không phải dataset nghiên cứu.**
Dùng để kiểm thử pipeline và demo giao diện, không được trích dẫn là dữ liệu thật trong báo cáo.

- **CV thật (đã có)**: 100 CV tiếng Anh từ Kaggle, 23 nhãn nghề — `data/kaggle/Resume_small.csv`.
  Đọc [`data/kaggle/README.md`](data/kaggle/README.md) (nguồn, đặc điểm dữ liệu, ánh xạ ngành, kết quả đã đo).

  ```bash
  cd matching_service
  python import_kaggle_resumes.py ../data/kaggle/Resume_small.csv    # nạp vào kho hồ sơ (chạy lại không trùng)
  python evaluate_kaggle.py ../data/kaggle/Resume_small.csv          # thực nghiệm gợi ý việc làm đúng ngành
  ```
- **JD thật**: `matching_service/crawl_jds.py` là khung sườn — phải tự kiểm tra HTML thật bằng DevTools và
  chỉnh các CSS selector đánh dấu `TODO`. Script tự kiểm tra robots.txt, bỏ qua trang lỗi và URL trùng.
  Ghi rõ nguồn, số lượng, thời điểm crawl trong báo cáo.

## Triển khai thật (production)

- `NODE_ENV=production`, JWT_SECRET và INTERNAL_API_KEY ngẫu nhiên; **không** chạy `seed_data.py`.
- `cd frontend && npm run build`, phục vụ thư mục `dist/` bằng Nginx và chuyển `/api/` tới backend
  (hoặc đặt `VITE_API_BASE` + `CORS_ORIGIN` nếu frontend và backend khác domain).
- matching_service chỉ lắng nghe `127.0.0.1` / mạng nội bộ, không mở ra internet.
- Chưa hỗ trợ OCR cho PDF scan ảnh (hệ thống báo lỗi rõ ràng và gợi ý dùng PDF văn bản/DOCX).
