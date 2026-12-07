-- ============================================================
-- SCHEMA: Hệ thống tuyển dụng tích hợp AI (TalentMatch AI)
-- Yêu cầu: PostgreSQL 14+ và extension pgvector >= 0.5.0 (cần HNSW)
--
-- File này CHẠY LẠI ĐƯỢC NHIỀU LẦN (idempotent):
--   - DB trống        -> tạo toàn bộ bảng
--   - DB của bản cũ   -> phần "NÂNG CẤP" cuối file thêm các cột/bảng còn thiếu
-- Cách chạy: docker compose tự chạy ở lần đầu; các lần sau dùng
--   cd backend && npm run db:init
-- ============================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------
-- Tài khoản & hồ sơ (UC-01, UC-08)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id                       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email                    TEXT UNIQUE NOT NULL,          -- luôn lưu chữ thường
    password_hash            TEXT NOT NULL,
    role                     TEXT NOT NULL CHECK (role IN ('candidate', 'recruiter')),
    email_verified           BOOLEAN NOT NULL DEFAULT true,
    verify_token_hash        TEXT,                          -- SHA-256 của token, không lưu token gốc
    verify_token_expires_at  TIMESTAMPTZ,
    status                   TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'locked')),
    created_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS candidate_profiles (
    user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    full_name   TEXT NOT NULL,
    phone       TEXT,
    headline    TEXT,                                       -- VD: "Kế toán tổng hợp 3 năm kinh nghiệm"
    location    TEXT
);

CREATE TABLE IF NOT EXISTS recruiter_profiles (
    user_id       UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    company_name  TEXT NOT NULL,
    tax_code      TEXT NOT NULL,
    website       TEXT,
    is_verified   BOOLEAN NOT NULL DEFAULT true              -- Cột tương thích dữ liệu cũ; không còn chặn quyền
);

-- ------------------------------------------------------------
-- Danh mục dùng chung: ngành nghề & kỹ năng
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS industries (
    code        TEXT PRIMARY KEY,                           -- VD: 'it', 'marketing', 'finance'
    name        TEXT NOT NULL,                              -- tên hiển thị tiếng Việt
    sort_order  INT NOT NULL DEFAULT 0
);

INSERT INTO industries (code, name, sort_order) VALUES
    ('it',               'Công nghệ thông tin',                  1),
    ('marketing',        'Marketing – Truyền thông',             2),
    ('sales',            'Kinh doanh – Bán hàng',                3),
    ('finance',          'Kế toán – Tài chính – Ngân hàng',      4),
    ('hr',               'Nhân sự – Hành chính',                 5),
    ('customer-service', 'Chăm sóc khách hàng',                  6),
    ('design',           'Thiết kế – Sáng tạo',                  7),
    ('logistics',        'Logistics – Xuất nhập khẩu',           8),
    ('manufacturing',    'Sản xuất – Kỹ thuật',                  9),
    ('education',        'Giáo dục – Đào tạo',                  10),
    ('healthcare',       'Y tế – Dược',                         11),
    ('hospitality',      'Nhà hàng – Khách sạn – Du lịch',      12),
    ('other',            'Ngành khác',                          99)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order;

-- Kích thước vector = 384, khớp với model 'paraphrase-multilingual-MiniLM-L12-v2'.
-- Nếu đổi model (VD: multilingual-e5-base = 768 chiều) thì phải đổi số này
-- và sinh lại embedding cho toàn bộ dữ liệu cũ.
CREATE TABLE IF NOT EXISTS skills (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name          TEXT UNIQUE NOT NULL,                     -- tên chuẩn hoá, VD: 'react', 'ke-toan'
    display_name  TEXT NOT NULL,                            -- tên hiển thị, VD: 'React.js', 'Kế toán'
    category      TEXT,                                     -- nhóm kỹ năng, VD: 'backend', 'finance', 'soft-skill'
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- CV (UC-02)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cvs (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    file_name      TEXT,
    raw_text       TEXT NOT NULL,
    embedding      VECTOR(384),
    total_score    INT CHECK (total_score BETWEEN 0 AND 100),
    criteria       JSONB,                                   -- điểm 5 tiêu chí
    suggestions    JSONB,                                   -- gợi ý cải thiện
    strengths      JSONB,                                   -- điểm mạnh nhận diện được
    model_version  TEXT,                                    -- để tái lập/giải trình kết quả chấm
    uploaded_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Tin tuyển dụng (UC-05, UC-06, UC-09)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS job_postings (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recruiter_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    industry_code     TEXT REFERENCES industries(code),     -- ngành nghề của tin
    title             TEXT NOT NULL,
    description       TEXT NOT NULL,
    location          TEXT,
    employment_type   TEXT,                                 -- Toàn thời gian | Bán thời gian | Thực tập | Remote | Hybrid
    salary_min        INT CHECK (salary_min >= 0),
    salary_max        INT CHECK (salary_max >= 0),
    -- Tin mới được công khai ngay; nhà tuyển dụng tự quản lý nội dung và trạng thái tin.
    status            TEXT NOT NULL DEFAULT 'open'
                      CHECK (status IN ('pending_review', 'open', 'closed', 'rejected')),
    rejection_reason  TEXT,
    embedding         VECTOR(384),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max)
);

-- Kỹ năng trích xuất từ CV
CREATE TABLE IF NOT EXISTS cv_skills (
    cv_id     UUID REFERENCES cvs(id) ON DELETE CASCADE,
    skill_id  UUID REFERENCES skills(id) ON DELETE CASCADE,
    PRIMARY KEY (cv_id, skill_id)
);

-- Kỹ năng yêu cầu trong JD
CREATE TABLE IF NOT EXISTS jd_skills (
    job_posting_id  UUID REFERENCES job_postings(id) ON DELETE CASCADE,
    skill_id        UUID REFERENCES skills(id) ON DELETE CASCADE,
    is_required     BOOLEAN NOT NULL DEFAULT true,          -- false = kỹ năng cộng điểm
    PRIMARY KEY (job_posting_id, skill_id)
);

-- ------------------------------------------------------------
-- Ứng tuyển (UC-04, UC-07)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS applications (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    candidate_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    cv_id           UUID NOT NULL REFERENCES cvs(id) ON DELETE CASCADE,
    job_posting_id  UUID NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
    cover_letter    TEXT,
    status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'reviewed', 'accepted', 'rejected')),
    applied_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    interview_invite_sent_at TIMESTAMPTZ,
    interview_response TEXT CHECK (interview_response IN ('accepted', 'declined')),
    interview_responded_at TIMESTAMPTZ
);

-- ------------------------------------------------------------
-- Cấu hình hệ thống (UC-11)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS system_config (
    key    TEXT PRIMARY KEY,
    value  TEXT NOT NULL
);

INSERT INTO system_config (key, value) VALUES ('match_threshold', '0.6')
    ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- NÂNG CẤP DB CỦA BẢN CŨ
-- (bản cũ tạo bảng bằng matching_service/schema.sql + backend/schema_auth.sql;
--  CREATE TABLE IF NOT EXISTS ở trên KHÔNG sửa bảng đã có, nên phải thêm cột ở đây.
--  Với DB mới tạo, các lệnh dưới đây không làm gì cả.)
-- ============================================================
ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_token_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_token_expires_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
UPDATE users
SET email_verified = true, verify_token_hash = NULL, verify_token_expires_at = NULL
WHERE email_verified IS DISTINCT FROM true
   OR verify_token_hash IS NOT NULL
   OR verify_token_expires_at IS NOT NULL;
ALTER TABLE users ALTER COLUMN email_verified SET DEFAULT true;
ALTER TABLE users ALTER COLUMN email_verified SET NOT NULL;

-- Tài khoản Admin cũ được giữ lại nhưng không còn đăng nhập/được cấp quyền trong ứng dụng.
-- Chỉ siết CHECK khi DB không còn tài khoản legacy để tránh xoá/sửa dữ liệu người dùng.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM users WHERE role = 'admin') THEN
        ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
        ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('candidate', 'recruiter'));
    END IF;
END $$;

ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS headline TEXT;
ALTER TABLE candidate_profiles ADD COLUMN IF NOT EXISTS location TEXT;

ALTER TABLE recruiter_profiles ADD COLUMN IF NOT EXISTS website TEXT;
ALTER TABLE recruiter_profiles ALTER COLUMN is_verified SET DEFAULT true;

ALTER TABLE cvs ADD COLUMN IF NOT EXISTS file_name TEXT;
ALTER TABLE cvs ADD COLUMN IF NOT EXISTS criteria JSONB;
ALTER TABLE cvs ADD COLUMN IF NOT EXISTS suggestions JSONB;
ALTER TABLE cvs ADD COLUMN IF NOT EXISTS strengths JSONB;
ALTER TABLE cvs ADD COLUMN IF NOT EXISTS model_version TEXT;

ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS industry_code TEXT REFERENCES industries(code);
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS employment_type TEXT;
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE job_postings ALTER COLUMN status SET DEFAULT 'open';
UPDATE job_postings SET status = 'open' WHERE status = 'pending_review';

ALTER TABLE applications ADD COLUMN IF NOT EXISTS candidate_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS cover_letter TEXT;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
UPDATE applications a SET candidate_id = c.user_id
    FROM cvs c
    WHERE a.cv_id = c.id AND a.candidate_id IS NULL
      AND EXISTS (SELECT 1 FROM users u WHERE u.id = c.user_id);

CREATE TABLE IF NOT EXISTS recruiter_notifications (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recruiter_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    application_id  UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    notification_type TEXT NOT NULL DEFAULT 'application_received'
                    CHECK (notification_type IN ('application_received', 'interview_accepted')),
    message         TEXT NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    read_at         TIMESTAMPTZ
);
ALTER TABLE recruiter_notifications ADD COLUMN IF NOT EXISTS notification_type TEXT NOT NULL DEFAULT 'application_received';
ALTER TABLE recruiter_notifications ADD COLUMN IF NOT EXISTS message TEXT NOT NULL DEFAULT '';
ALTER TABLE recruiter_notifications DROP CONSTRAINT IF EXISTS recruiter_notifications_application_id_key;
ALTER TABLE recruiter_notifications DROP CONSTRAINT IF EXISTS recruiter_notifications_notification_type_check;
ALTER TABLE recruiter_notifications ADD CONSTRAINT recruiter_notifications_notification_type_check
    CHECK (notification_type IN ('application_received', 'interview_accepted'));

CREATE TABLE IF NOT EXISTS candidate_application_notifications (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    candidate_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    application_id  UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    status          TEXT NOT NULL CHECK (status IN ('pending', 'reviewed', 'accepted', 'rejected')),
    message         TEXT NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    read_at         TIMESTAMPTZ
);
ALTER TABLE candidate_application_notifications ADD COLUMN IF NOT EXISTS message TEXT NOT NULL DEFAULT '';
ALTER TABLE applications ADD COLUMN IF NOT EXISTS interview_invite_sent_at TIMESTAMPTZ;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS interview_response TEXT;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS interview_responded_at TIMESTAMPTZ;
ALTER TABLE applications DROP CONSTRAINT IF EXISTS applications_interview_response_check;
ALTER TABLE applications ADD CONSTRAINT applications_interview_response_check
    CHECK (interview_response IN ('accepted', 'declined') OR interview_response IS NULL);

INSERT INTO recruiter_notifications (recruiter_id, application_id, created_at, read_at)
SELECT j.recruiter_id, a.id, a.applied_at,
       CASE WHEN a.status = 'pending' THEN NULL ELSE COALESCE(a.updated_at, a.applied_at) END
FROM applications a
JOIN job_postings j ON j.id = a.job_posting_id
WHERE NOT EXISTS (
    SELECT 1 FROM recruiter_notifications n
    WHERE n.application_id = a.id AND n.notification_type = 'application_received'
);

INSERT INTO candidate_application_notifications (candidate_id, application_id, status, created_at)
SELECT a.candidate_id, a.id, a.status, a.updated_at
FROM applications a
WHERE a.candidate_id IS NOT NULL
  AND a.status <> 'pending'
  AND NOT EXISTS (
      SELECT 1 FROM candidate_application_notifications n WHERE n.application_id = a.id
  );

-- ------------------------------------------------------------
-- Index & ràng buộc duy nhất
-- ------------------------------------------------------------
-- Chặn ứng tuyển trùng (luồng rẽ nhánh 3a UC-04): mỗi ứng viên chỉ nộp 1 lần/tin, kể cả khi đổi CV
CREATE UNIQUE INDEX IF NOT EXISTS uq_applications_candidate_job ON applications (candidate_id, job_posting_id);

-- HNSW cho tìm kiếm vector (pgvector >= 0.5.0), vector_cosine_ops vì dùng cosine similarity
CREATE INDEX IF NOT EXISTS idx_cvs_embedding  ON cvs USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_jobs_embedding ON job_postings USING hnsw (embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS idx_jobs_status        ON job_postings (status);
CREATE INDEX IF NOT EXISTS idx_jobs_industry      ON job_postings (industry_code);
CREATE INDEX IF NOT EXISTS idx_jobs_recruiter     ON job_postings (recruiter_id);
CREATE INDEX IF NOT EXISTS idx_cvs_user           ON cvs (user_id, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_job   ON applications (job_posting_id);
CREATE INDEX IF NOT EXISTS idx_applications_cand  ON applications (candidate_id);
CREATE INDEX IF NOT EXISTS idx_recruiter_notifications_unread
    ON recruiter_notifications (recruiter_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_candidate_notifications_unread
    ON candidate_application_notifications (candidate_id, created_at DESC) WHERE read_at IS NULL;
