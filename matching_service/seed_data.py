"""
seed_data.py
------------
CẢNH BÁO: đây là dữ liệu MẪU tự viết để test pipeline và demo giao diện, KHÔNG phải
dataset nghiên cứu. Dữ liệu thật của đồ án:
  - CV: Kaggle (data/kaggle/Resume_small.csv) -> nạp bằng import_kaggle_resumes.py
  - JD: tự crawl (xem crawl_jds.py), ghi rõ nguồn + số lượng + thời điểm crawl

Script này (chạy lại nhiều lần không bị nhân đôi dữ liệu):
1. Seed bảng `skills` (danh mục kỹ năng chuẩn hoá dùng chung, NHIỀU NGÀNH NGHỀ)
2. Tạo tài khoản demo (nhà tuyển dụng / ứng viên) — CHỈ dùng ở máy local
3. Seed JD mẫu của 12 nhóm ngành + embedding
4. Seed CV mẫu (CNTT, Marketing, Kế toán...) + embedding + điểm cho các ứng viên demo

Chạy: python seed_data.py
"""

from __future__ import annotations

import asyncio

import config  # noqa: F401  (nạp .env)

# Ngành nghề (bản sao bảng `industries` trong db/schema.sql, dùng cho demo_app không cần DB)
INDUSTRIES = {
    "it": "Công nghệ thông tin",
    "marketing": "Marketing – Truyền thông",
    "sales": "Kinh doanh – Bán hàng",
    "finance": "Kế toán – Tài chính – Ngân hàng",
    "hr": "Nhân sự – Hành chính",
    "customer-service": "Chăm sóc khách hàng",
    "design": "Thiết kế – Sáng tạo",
    "logistics": "Logistics – Xuất nhập khẩu",
    "manufacturing": "Sản xuất – Kỹ thuật",
    "education": "Giáo dục – Đào tạo",
    "healthcare": "Y tế – Dược",
    "hospitality": "Nhà hàng – Khách sạn – Du lịch",
    "other": "Ngành khác",
}

# (name chuẩn hoá, tên hiển thị, category)
# name viết thường, không dấu, nối bằng "-": extract_skills tự hiểu cả dạng có dấu cách
# (VD "ke-toan" khớp "Kế toán"). Tránh tên dễ trùng từ thông dụng: "thuế" ≈ "thuê" nên dùng
# "ke-khai-thue"; "dược" ≈ "được" nên dùng "duoc-si".
SAMPLE_SKILLS = [
    ("python", "Python", "backend"),
    ("java", "Java", "backend"),
    ("javascript", "JavaScript", "frontend"),
    ("typescript", "TypeScript", "frontend"),
    ("html", "HTML", "frontend"),
    ("css", "CSS", "frontend"),
    ("react", "React.js", "frontend"),
    ("vue", "Vue.js", "frontend"),
    ("node.js", "Node.js", "backend"),
    ("django", "Django", "backend"),
    ("fastapi", "FastAPI", "backend"),
    ("spring-boot", "Spring Boot", "backend"),
    ("rest-api", "REST API", "backend"),
    ("postgresql", "PostgreSQL", "database"),
    ("mysql", "MySQL", "database"),
    ("mongodb", "MongoDB", "database"),
    ("redis", "Redis", "database"),
    ("sql", "SQL", "database"),
    ("docker", "Docker", "devops"),
    ("kubernetes", "Kubernetes", "devops"),
    ("aws", "AWS", "devops"),
    ("ci-cd", "CI/CD", "devops"),
    ("linux", "Linux", "devops"),
    ("git", "Git", "tool"),
    ("machine-learning", "Machine Learning", "ai"),
    ("deep-learning", "Deep Learning", "ai"),
    ("nlp", "NLP", "ai"),
    ("pytorch", "PyTorch", "ai"),
    ("pandas", "Pandas", "data"),
    ("excel", "Excel", "data"),
    ("power-bi", "Power BI", "data"),
    ("agile", "Agile/Scrum", "soft-skill"),
    ("communication", "Giao tiếp", "soft-skill"),
    ("teamwork", "Làm việc nhóm", "soft-skill"),
    ("thuyet-trinh", "Thuyết trình", "soft-skill"),
    ("lanh-dao", "Lãnh đạo nhóm", "soft-skill"),
    ("english", "Tiếng Anh", "language"),
    ("ielts", "IELTS", "language"),
    ("toeic", "TOEIC", "language"),
    ("tieng-nhat", "Tiếng Nhật", "language"),
    ("tieng-trung", "Tiếng Trung", "language"),
    ("tieng-han", "Tiếng Hàn", "language"),
    ("tin-hoc-van-phong", "Tin học văn phòng", "office"),
    # Marketing – Truyền thông
    ("digital-marketing", "Digital Marketing", "marketing"),
    ("seo", "SEO", "marketing"),
    ("content-marketing", "Content Marketing", "marketing"),
    ("facebook-ads", "Facebook Ads", "marketing"),
    ("google-ads", "Google Ads", "marketing"),
    ("google-analytics", "Google Analytics", "marketing"),
    ("copywriting", "Copywriting", "marketing"),
    # Kinh doanh – Bán hàng / Chăm sóc khách hàng
    ("ban-hang", "Bán hàng", "sales"),
    ("dam-phan", "Đàm phán", "sales"),
    ("crm", "CRM", "sales"),
    ("telesales", "Telesales", "sales"),
    ("cham-soc-khach-hang", "Chăm sóc khách hàng", "customer-service"),
    # Kế toán – Tài chính
    ("ke-toan", "Kế toán", "finance"),
    ("misa", "MISA", "finance"),
    ("ke-khai-thue", "Kê khai thuế", "finance"),
    ("bao-cao-tai-chinh", "Báo cáo tài chính", "finance"),
    ("kiem-toan", "Kiểm toán", "finance"),
    # Nhân sự – Hành chính
    ("tuyen-dung-nhan-su", "Tuyển dụng nhân sự", "hr"),
    ("cb-luong-thuong", "C&B – Lương thưởng", "hr"),
    ("luat-lao-dong", "Luật lao động", "hr"),
    # Thiết kế – Sáng tạo
    ("photoshop", "Photoshop", "design"),
    ("illustrator", "Illustrator", "design"),
    ("figma", "Figma", "design"),
    ("canva", "Canva", "design"),
    ("ui-ux", "UI/UX", "design"),
    ("dung-video", "Dựng video", "design"),
    # Logistics – Xuất nhập khẩu
    ("xuat-nhap-khau", "Xuất nhập khẩu", "logistics"),
    ("khai-bao-hai-quan", "Khai báo hải quan", "logistics"),
    ("logistics", "Logistics", "logistics"),
    ("incoterms", "Incoterms", "logistics"),
    ("quan-ly-kho", "Quản lý kho", "logistics"),
    # Sản xuất – Kỹ thuật
    ("autocad", "AutoCAD", "engineering"),
    ("solidworks", "SolidWorks", "engineering"),
    ("qa-qc", "QA/QC", "engineering"),
    ("iso-9001", "ISO 9001", "engineering"),
    ("lean", "Lean / 5S", "engineering"),
    # Giáo dục
    ("giang-day", "Giảng dạy", "education"),
    ("soan-giao-an", "Soạn giáo án", "education"),
    # Y tế
    ("dieu-duong", "Điều dưỡng", "healthcare"),
    ("cham-soc-benh-nhan", "Chăm sóc bệnh nhân", "healthcare"),
    ("duoc-si", "Dược sĩ", "healthcare"),
    # Nhà hàng – Khách sạn – Du lịch
    ("le-tan", "Lễ tân", "hospitality"),
    ("pha-che", "Pha chế", "hospitality"),
    ("huong-dan-du-lich", "Hướng dẫn du lịch", "hospitality"),
    # Bổ sung sau khi chạy thử trên CV thật (Kaggle): các kỹ năng hay gặp mà danh mục cũ chưa có
    ("php", "PHP", "backend"),
    ("csharp", "C#", "backend"),
    ("cpp", "C++", "backend"),
    ("quan-tri-mang", "Quản trị mạng", "devops"),
    ("ho-tro-ky-thuat", "Hỗ trợ kỹ thuật (IT Helpdesk)", "devops"),
    ("quan-ly-du-an", "Quản lý dự án", "soft-skill"),
    ("giai-quyet-van-de", "Giải quyết vấn đề", "soft-skill"),
    ("quan-he-cong-chung", "Quan hệ công chúng (PR)", "marketing"),
    ("phat-trien-kinh-doanh", "Phát triển kinh doanh", "sales"),
    ("phan-tich-tai-chinh", "Phân tích tài chính", "finance"),
    ("phap-ly", "Pháp lý – tư vấn luật", "legal"),
    ("mua-hang", "Mua hàng (Purchasing)", "logistics"),
    ("an-toan-lao-dong", "An toàn lao động", "engineering"),
    ("bao-tri-thiet-bi", "Bảo trì – bảo dưỡng thiết bị", "engineering"),
    ("so-cap-cuu", "Sơ cấp cứu (CPR/First Aid)", "healthcare"),
    ("ho-so-benh-an-dien-tu", "Hồ sơ bệnh án điện tử (EMR)", "healthcare"),
    ("nau-an", "Nấu ăn – chế biến món ăn", "hospitality"),
    ("an-toan-thuc-pham", "Vệ sinh an toàn thực phẩm", "hospitality"),
]

DEMO_RECRUITER = "recruiter@demo.local"

# Mật khẩu demo — chỉ dùng ở máy local, KHÔNG chạy script này trên server thật.
DEMO_ACCOUNTS = [
    {"email": DEMO_RECRUITER, "password": "Recruiter@123", "role": "recruiter",
     "company_name": "Công ty TNHH Demo TalentMatch", "tax_code": "0101234567"},
    {"email": "thuongmai@demo.local", "password": "Recruiter@123", "role": "recruiter",
     "company_name": "Công ty CP Demo Thương mại & Dịch vụ", "tax_code": "0301234567"},
    {"email": "sanxuat@demo.local", "password": "Recruiter@123", "role": "recruiter",
     "company_name": "Công ty TNHH Demo Sản xuất & Logistics", "tax_code": "0201234567"},
    {"email": "dichvu@demo.local", "password": "Recruiter@123", "role": "recruiter",
     "company_name": "Tập đoàn Demo Giáo dục – Y tế – Du lịch", "tax_code": "0401234567"},
    {"email": "candidate@demo.local", "password": "Candidate@123", "role": "candidate",
     "full_name": "Nguyễn Văn An", "headline": "Backend Developer · 3 năm kinh nghiệm", "location": "TP. Hồ Chí Minh"},
    {"email": "binh.tran@demo.local", "password": "Candidate@123", "role": "candidate",
     "full_name": "Trần Thị Bình", "headline": "Frontend Developer · React", "location": "Hà Nội"},
    {"email": "chau.le@demo.local", "password": "Candidate@123", "role": "candidate",
     "full_name": "Lê Minh Châu", "headline": "Data Analyst · SQL, Power BI", "location": "TP. Hồ Chí Minh"},
    {"email": "ha.pham@demo.local", "password": "Candidate@123", "role": "candidate",
     "full_name": "Phạm Thu Hà", "headline": "Digital Marketing · 3 năm kinh nghiệm", "location": "TP. Hồ Chí Minh"},
    {"email": "huy.do@demo.local", "password": "Candidate@123", "role": "candidate",
     "full_name": "Đỗ Quang Huy", "headline": "Kế toán tổng hợp · MISA", "location": "TP. Hồ Chí Minh"},
]

# JD mẫu — mô phỏng cấu trúc thật, nội dung rút gọn để demo
SAMPLE_JDS = [
    {
        "title": "Backend Developer (Python)",
        "industry": "it",
        "description": (
            "Tuyển Backend Developer thành thạo Python, FastAPI hoặc Django để phát triển hệ thống "
            "thanh toán phục vụ hàng triệu người dùng.\n"
            "Yêu cầu: hiểu biết PostgreSQL, thiết kế REST API, viết unit test; có kinh nghiệm Docker là lợi thế.\n"
            "Làm việc trong môi trường Agile, 2+ năm kinh nghiệm. Quy trình code review chặt chẽ với Git."
        ),
        "location": "TP. Hồ Chí Minh",
        "employment_type": "Toàn thời gian",
        "salary_min": 18_000_000,
        "salary_max": 30_000_000,
        "required_skills": ["python", "postgresql", "rest-api"],
        "optional_skills": ["docker", "fastapi", "django", "git"],
    },
    {
        "title": "Frontend Developer (React)",
        "industry": "it",
        "description": (
            "Cần Frontend Developer giỏi React, TypeScript để xây dựng dashboard quản trị cho khách hàng doanh nghiệp.\n"
            "Yêu cầu kinh nghiệm làm việc với REST API, HTML/CSS responsive và Git. "
            "Ưu tiên ứng viên đã dùng qua Vue.js hoặc các framework tương tự, quan tâm tới hiệu năng và trải nghiệm người dùng."
        ),
        "location": "Hà Nội",
        "employment_type": "Toàn thời gian",
        "salary_min": 15_000_000,
        "salary_max": 25_000_000,
        "required_skills": ["react", "typescript", "git"],
        "optional_skills": ["vue", "rest-api", "html", "css"],
    },
    {
        "title": "AI Engineer / NLP",
        "industry": "it",
        "description": (
            "Tuyển AI Engineer có kinh nghiệm Machine Learning, NLP, Python để phát triển hệ thống "
            "tìm kiếm ngữ nghĩa và phân loại văn bản tiếng Việt.\n"
            "Ưu tiên ứng viên từng làm việc với mô hình embedding, vector database, PyTorch, PostgreSQL và Docker."
        ),
        "location": "Remote",
        "employment_type": "Remote",
        "salary_min": 25_000_000,
        "salary_max": 45_000_000,
        "required_skills": ["python", "machine-learning", "nlp"],
        "optional_skills": ["pytorch", "postgresql", "docker"],
    },
    {
        "title": "DevOps Engineer",
        "industry": "it",
        "description": (
            "Vận hành hạ tầng cloud cho các sản phẩm SaaS: xây dựng pipeline CI/CD, đóng gói dịch vụ bằng Docker, "
            "triển khai trên Kubernetes, giám sát hệ thống Linux.\n"
            "Có kinh nghiệm AWS là lợi thế. Phối hợp với đội phát triển qua Git."
        ),
        "location": "Đà Nẵng",
        "employment_type": "Toàn thời gian",
        "salary_min": 22_000_000,
        "salary_max": 38_000_000,
        "required_skills": ["docker", "kubernetes", "linux", "ci-cd"],
        "optional_skills": ["aws", "git"],
    },
    {
        "title": "Data Analyst",
        "industry": "it",
        "description": (
            "Phân tích dữ liệu bán hàng và hành vi khách hàng, xây dựng báo cáo định kỳ cho ban giám đốc.\n"
            "Yêu cầu thành thạo SQL và Excel; biết Power BI, Python (Pandas) là lợi thế. "
            "Kỹ năng giao tiếp tốt để trình bày kết quả cho các phòng ban."
        ),
        "location": "TP. Hồ Chí Minh",
        "employment_type": "Toàn thời gian",
        "salary_min": 14_000_000,
        "salary_max": 22_000_000,
        "required_skills": ["sql", "excel"],
        "optional_skills": ["power-bi", "python", "pandas", "communication"],
    },
    {
        "title": "Fullstack Developer (Node.js)",
        "industry": "it",
        "description": (
            "Phát triển sản phẩm thương mại điện tử end-to-end: API bằng Node.js, giao diện React, dữ liệu MongoDB.\n"
            "Ưu tiên ứng viên dùng TypeScript, Docker và có kinh nghiệm thiết kế REST API."
        ),
        "location": "Hà Nội",
        "employment_type": "Toàn thời gian",
        "salary_min": 20_000_000,
        "salary_max": 32_000_000,
        "required_skills": ["node.js", "react", "mongodb"],
        "optional_skills": ["typescript", "docker", "rest-api"],
    },
    {
        "title": "Chuyên viên Digital Marketing",
        "industry": "marketing",
        "recruiter": "thuongmai@demo.local",
        "description": (
            "Lập kế hoạch và triển khai các chiến dịch quảng cáo Facebook Ads, Google Ads cho chuỗi cửa hàng bán lẻ.\n"
            "Tối ưu SEO website, triển khai content marketing cùng đội nội dung, theo dõi số liệu bằng Google Analytics.\n"
            "Yêu cầu 2 năm kinh nghiệm digital marketing, biết thiết kế ấn phẩm cơ bản bằng Canva là lợi thế."
        ),
        "location": "TP. Hồ Chí Minh",
        "employment_type": "Toàn thời gian",
        "salary_min": 12_000_000,
        "salary_max": 20_000_000,
        "required_skills": ["digital-marketing", "facebook-ads", "seo"],
        "optional_skills": ["google-ads", "content-marketing", "google-analytics", "canva"],
    },
    {
        "title": "Nhân viên Kinh doanh B2B",
        "industry": "sales",
        "recruiter": "thuongmai@demo.local",
        "description": (
            "Tìm kiếm khách hàng doanh nghiệp và bán hàng thiết bị văn phòng theo chỉ tiêu tháng.\n"
            "Tư vấn giải pháp, đàm phán và ký kết hợp đồng, quản lý thông tin khách hàng trên CRM.\n"
            "Lương cứng + hoa hồng theo doanh số. Kỹ năng giao tiếp, thuyết trình tốt; biết tiếng Anh là lợi thế."
        ),
        "location": "Hà Nội",
        "employment_type": "Toàn thời gian",
        "salary_min": 10_000_000,
        "salary_max": 25_000_000,
        "required_skills": ["ban-hang", "dam-phan", "communication"],
        "optional_skills": ["crm", "thuyet-trinh", "english"],
    },
    {
        "title": "Kế toán tổng hợp",
        "industry": "finance",
        "recruiter": "thuongmai@demo.local",
        "description": (
            "Hạch toán nghiệp vụ kế toán phát sinh trên phần mềm MISA, đối chiếu công nợ, theo dõi tài sản.\n"
            "Lập báo cáo tài chính, kê khai thuế GTGT và thuế TNCN hằng tháng, quyết toán cuối năm.\n"
            "Yêu cầu tốt nghiệp chuyên ngành kế toán, thành thạo Excel, 2 năm kinh nghiệm ở vị trí tương đương."
        ),
        "location": "TP. Hồ Chí Minh",
        "employment_type": "Toàn thời gian",
        "salary_min": 13_000_000,
        "salary_max": 18_000_000,
        "required_skills": ["ke-toan", "misa", "excel"],
        "optional_skills": ["ke-khai-thue", "bao-cao-tai-chinh"],
    },
    {
        "title": "Chuyên viên Tuyển dụng",
        "industry": "hr",
        "recruiter": "thuongmai@demo.local",
        "description": (
            "Phụ trách tuyển dụng nhân sự cho khối cửa hàng: đăng tin, sàng lọc hồ sơ, phỏng vấn và đón tiếp nhân viên mới.\n"
            "Phối hợp bộ phận C&B về lương thưởng, hợp đồng; nắm vững luật lao động.\n"
            "Giao tiếp tốt, thành thạo tin học văn phòng."
        ),
        "location": "Đà Nẵng",
        "employment_type": "Toàn thời gian",
        "salary_min": 11_000_000,
        "salary_max": 16_000_000,
        "required_skills": ["tuyen-dung-nhan-su", "communication"],
        "optional_skills": ["luat-lao-dong", "cb-luong-thuong", "tin-hoc-van-phong"],
    },
    {
        "title": "Nhân viên Chăm sóc khách hàng",
        "industry": "customer-service",
        "recruiter": "thuongmai@demo.local",
        "description": (
            "Chăm sóc khách hàng qua điện thoại, chat và email: tiếp nhận, xử lý yêu cầu và ghi nhận thông tin trên CRM.\n"
            "Theo dõi khiếu nại đến khi hoàn tất, đề xuất cải thiện chất lượng dịch vụ.\n"
            "Giọng nói rõ ràng, kiên nhẫn, kỹ năng giao tiếp tốt, sử dụng tin học văn phòng."
        ),
        "location": "Hà Nội",
        "employment_type": "Toàn thời gian",
        "salary_min": 8_000_000,
        "salary_max": 12_000_000,
        "required_skills": ["cham-soc-khach-hang", "communication"],
        "optional_skills": ["crm", "tin-hoc-van-phong"],
    },
    {
        "title": "Graphic Designer",
        "industry": "design",
        "recruiter": "thuongmai@demo.local",
        "description": (
            "Thiết kế ấn phẩm truyền thông online và offline: banner, poster, bao bì, bài đăng mạng xã hội.\n"
            "Thành thạo Photoshop và Illustrator; biết Figma, Canva, dựng video ngắn là lợi thế.\n"
            "Có portfolio thể hiện phong cách thiết kế."
        ),
        "location": "TP. Hồ Chí Minh",
        "employment_type": "Hybrid",
        "salary_min": 12_000_000,
        "salary_max": 22_000_000,
        "required_skills": ["photoshop", "illustrator"],
        "optional_skills": ["figma", "canva", "dung-video"],
    },
    {
        "title": "Nhân viên Xuất nhập khẩu",
        "industry": "logistics",
        "recruiter": "sanxuat@demo.local",
        "description": (
            "Chuẩn bị bộ chứng từ xuất nhập khẩu, khai báo hải quan điện tử, làm việc với hãng tàu và forwarder.\n"
            "Điều phối logistics: theo dõi lịch giao hàng, phối hợp quản lý kho; hiểu điều kiện Incoterms.\n"
            "Đọc hiểu tiếng Anh chuyên ngành, sử dụng Excel thành thạo."
        ),
        "location": "Hải Phòng",
        "employment_type": "Toàn thời gian",
        "salary_min": 10_000_000,
        "salary_max": 16_000_000,
        "required_skills": ["xuat-nhap-khau", "khai-bao-hai-quan", "english"],
        "optional_skills": ["incoterms", "logistics", "quan-ly-kho", "excel"],
    },
    {
        "title": "Kỹ sư QA/QC sản xuất",
        "industry": "manufacturing",
        "recruiter": "sanxuat@demo.local",
        "description": (
            "Kiểm soát chất lượng đầu vào, trong quá trình và thành phẩm tại nhà máy linh kiện điện tử.\n"
            "Xây dựng và duy trì hệ thống quản lý chất lượng ISO 9001, triển khai Lean/5S.\n"
            "Đọc bản vẽ kỹ thuật AutoCAD; biết tiếng Nhật là lợi thế lớn."
        ),
        "location": "Bình Dương",
        "employment_type": "Toàn thời gian",
        "salary_min": 14_000_000,
        "salary_max": 22_000_000,
        "required_skills": ["qa-qc", "iso-9001"],
        "optional_skills": ["autocad", "lean", "tieng-nhat"],
    },
    {
        "title": "Giáo viên Tiếng Anh",
        "industry": "education",
        "recruiter": "dichvu@demo.local",
        "description": (
            "Giảng dạy tiếng Anh giao tiếp và luyện thi IELTS cho học viên từ 12 tuổi trở lên.\n"
            "Soạn giáo án, theo dõi tiến độ và báo cáo kết quả học tập cho phụ huynh.\n"
            "Yêu cầu IELTS 7.0 trở lên, kỹ năng thuyết trình và truyền cảm hứng."
        ),
        "location": "Hà Nội",
        "employment_type": "Bán thời gian",
        "salary_min": 12_000_000,
        "salary_max": 20_000_000,
        "required_skills": ["giang-day", "english"],
        "optional_skills": ["ielts", "soan-giao-an", "thuyet-trinh"],
    },
    {
        "title": "Điều dưỡng viên",
        "industry": "healthcare",
        "recruiter": "dichvu@demo.local",
        "description": (
            "Thực hiện chăm sóc bệnh nhân theo y lệnh của bác sĩ, theo dõi dấu hiệu sinh tồn, ghi hồ sơ điều dưỡng.\n"
            "Hướng dẫn người bệnh và người nhà về chế độ chăm sóc, làm việc nhóm với ê-kíp khám chữa bệnh.\n"
            "Có chứng chỉ hành nghề điều dưỡng, giao tiếp tốt, làm việc theo ca."
        ),
        "location": "TP. Hồ Chí Minh",
        "employment_type": "Toàn thời gian",
        "salary_min": 9_000_000,
        "salary_max": 14_000_000,
        "required_skills": ["dieu-duong", "cham-soc-benh-nhan"],
        "optional_skills": ["communication", "teamwork"],
    },
    {
        "title": "Lễ tân khách sạn",
        "industry": "hospitality",
        "recruiter": "dichvu@demo.local",
        "description": (
            "Lễ tân ca xoay: đón tiếp khách, làm thủ tục nhận và trả phòng, xử lý đặt phòng qua điện thoại và email.\n"
            "Giải đáp thắc mắc, chăm sóc khách hàng trong thời gian lưu trú.\n"
            "Giao tiếp tiếng Anh tốt; biết tiếng Hàn là lợi thế; sử dụng tin học văn phòng."
        ),
        "location": "Đà Nẵng",
        "employment_type": "Toàn thời gian",
        "salary_min": 8_000_000,
        "salary_max": 12_000_000,
        "required_skills": ["le-tan", "english", "cham-soc-khach-hang"],
        "optional_skills": ["tieng-han", "tin-hoc-van-phong"],
    },
    {
        "title": "Nhân viên Kinh doanh Phần mềm",
        "industry": "sales",
        "description": (
            "Công ty hoạt động tại Việt Nam từ 2015, cần tuyển nhân viên kinh doanh giải pháp phần mềm.\n"
            "Tư vấn giải pháp cho khách hàng doanh nghiệp, theo dõi cơ hội bán hàng và phối hợp với đội kỹ thuật.\n"
            "Yêu cầu kỹ năng giao tiếp tốt, sử dụng Excel; kinh nghiệm bán hàng B2B là lợi thế."
        ),
        "location": "Hà Nội",
        "employment_type": "Toàn thời gian",
        "salary_min": 10_000_000,
        "salary_max": 20_000_000,
        "required_skills": ["communication"],
        "optional_skills": ["excel"],
    },
]

# CV mẫu cho các ứng viên demo
SAMPLE_CVS = [
    {
        "email": "candidate@demo.local",
        "file_name": "CV_NguyenVanAn_Backend.pdf",
        "raw_text": """Nguyễn Văn An
Backend Developer
Email: an.nguyen@example.com | Điện thoại: 0912 345 678 | github.com/an-nguyen-demo

Mục tiêu nghề nghiệp
Backend Developer 3 năm kinh nghiệm với Python, mong muốn xây dựng hệ thống có tải lớn.

Kinh nghiệm làm việc
Backend Developer — Công ty Phần mềm ABC (03/2021 - nay)
- Xây dựng 12 REST API bằng FastAPI phục vụ 200.000 người dùng mỗi tháng
- Tối ưu truy vấn PostgreSQL, giảm 40% thời gian phản hồi
- Đóng gói dịch vụ bằng Docker, triển khai CI/CD với Git
Intern Backend — Công ty XYZ (06/2020 - 02/2021)
- Phát triển module báo cáo bằng Django, hoàn thành 3 dự án nội bộ

Học vấn
Đại học Bách khoa — Kỹ thuật phần mềm (2016 - 2020)

Kỹ năng
Python, FastAPI, Django, PostgreSQL, Redis, Docker, Git, Linux, Agile/Scrum

Dự án
Hệ thống đặt lịch khám bệnh: thiết kế cơ sở dữ liệu, xây dựng API, 5 thành viên
""",
    },
    {
        "email": "binh.tran@demo.local",
        "file_name": "CV_TranThiBinh_Frontend.pdf",
        "raw_text": """Trần Thị Bình
Frontend Developer
Email: binh.tran@example.com | Điện thoại: 0987 654 321

Giới thiệu
Frontend Developer 2 năm kinh nghiệm React, TypeScript, yêu thích thiết kế giao diện.

Kinh nghiệm làm việc
Frontend Developer — Công ty DEF (2022 - nay)
- Phát triển dashboard bằng React và TypeScript cho 50 khách hàng doanh nghiệp
- Cải thiện 35% tốc độ tải trang nhờ code splitting
- Làm việc với REST API, quản lý mã nguồn bằng Git

Học vấn
Đại học Công nghệ — Công nghệ thông tin (2018 - 2022)

Kỹ năng
React, TypeScript, JavaScript, HTML5, CSS3, Vue.js, Git, Tiếng Anh
""",
    },
    {
        "email": "chau.le@demo.local",
        "file_name": "CV_LeMinhChau_Data.docx",
        "raw_text": """Lê Minh Châu
Data Analyst
Email: chau.le@example.com | Điện thoại: +84 903 111 222

Tóm tắt
Data Analyst với kinh nghiệm SQL, Excel, Power BI và Python (Pandas).

Kinh nghiệm
Data Analyst — Công ty Bán lẻ GHI (2021 - nay)
- Xây dựng 20 báo cáo Power BI cho ban giám đốc
- Tự động hóa báo cáo bằng Python, tiết kiệm 10 giờ mỗi tuần
- Phân tích dữ liệu 1 triệu đơn hàng bằng SQL

Học vấn
Đại học Kinh tế — Hệ thống thông tin quản lý (2017 - 2021)

Kỹ năng
SQL, Excel, Power BI, Python, Pandas, Machine Learning cơ bản, Giao tiếp, Làm việc nhóm
""",
    },
    {
        "email": "ha.pham@demo.local",
        "file_name": "CV_PhamThuHa_Marketing.pdf",
        "raw_text": """Phạm Thu Hà
Digital Marketing Executive
Email: ha.pham@example.com | Điện thoại: 0938 222 333

Mục tiêu nghề nghiệp
Chuyên viên Digital Marketing 3 năm kinh nghiệm trong ngành bán lẻ, mong muốn phát triển lên vị trí trưởng nhóm.

Kinh nghiệm làm việc
Digital Marketing Executive — Công ty Bán lẻ JKL (2022 - nay)
- Triển khai chiến dịch Facebook Ads và Google Ads, tăng 45% đơn hàng online trong 6 tháng
- Tối ưu SEO website, đưa 30 từ khoá lên trang 1 Google
- Lập kế hoạch content marketing, theo dõi hiệu quả bằng Google Analytics
Marketing Assistant — Công ty MNO (2020 - 2022)
- Thiết kế ấn phẩm bằng Canva, quản lý 3 fanpage

Học vấn
Đại học Kinh tế — Marketing (2016 - 2020)

Kỹ năng
Digital Marketing, Facebook Ads, Google Ads, SEO, Content Marketing, Google Analytics, Canva, Tiếng Anh
""",
    },
    {
        "email": "huy.do@demo.local",
        "file_name": "CV_DoQuangHuy_KeToan.docx",
        "raw_text": """Đỗ Quang Huy
Kế toán tổng hợp
Email: huy.do@example.com | Điện thoại: 0977 444 555

Tóm tắt
Kế toán tổng hợp 4 năm kinh nghiệm tại doanh nghiệp thương mại, thành thạo MISA và Excel.

Kinh nghiệm làm việc
Kế toán tổng hợp — Công ty Thương mại PQR (2021 - nay)
- Hạch toán chứng từ trên MISA cho 200 giao dịch mỗi tháng
- Lập báo cáo tài chính quý và năm, kê khai thuế GTGT, thuế TNCN đúng hạn
- Đối chiếu công nợ, giảm 20% số công nợ quá hạn
Kế toán viên — Công ty STU (2019 - 2021)
- Theo dõi kho và tài sản cố định, hỗ trợ kiểm toán cuối năm

Học vấn
Học viện Tài chính — Kế toán doanh nghiệp (2015 - 2019)

Kỹ năng
Kế toán, MISA, Excel, Kê khai thuế, Báo cáo tài chính, Tin học văn phòng
""",
    },
]


async def _check_schema(conn) -> bool:
    """DB tạo bằng schema của bản cũ sẽ thiếu cột -> báo cách sửa thay vì lỗi giữa chừng."""
    required = {"candidate_profiles.headline", "job_postings.industry_code", "cvs.criteria", "industries.code"}
    rows = await conn.fetch(
        "SELECT table_name || '.' || column_name AS col FROM information_schema.columns "
        "WHERE table_schema = current_schema()"
    )
    missing = sorted(required - {r["col"] for r in rows})
    if missing:
        print(f"CSDL chưa đúng cấu trúc phiên bản này (thiếu: {', '.join(missing)}).")
        print("Cách sửa: cd ../backend && npm run db:init   (hoặc npm run db:reset -- --yes để tạo lại từ đầu)")
        return False
    return True


async def seed() -> None:
    import json

    import bcrypt

    from cv_scoring import score_cv
    from db import create_pool
    from embedding_service import embed_text, extract_skills

    pool = await create_pool()
    async with pool.acquire() as conn:
        if not await _check_schema(conn):
            await pool.close()
            raise SystemExit(1)

        print("1. Seeding bảng skills...")
        await conn.executemany(
            """
            INSERT INTO skills (name, display_name, category) VALUES ($1, $2, $3)
            ON CONFLICT (name) DO UPDATE SET display_name = EXCLUDED.display_name, category = EXCLUDED.category
            """,
            SAMPLE_SKILLS,
        )
        catalog = await conn.fetch("SELECT id, name, display_name, category FROM skills")
        skill_ids = {r["name"]: r["id"] for r in catalog}
        skill_categories = {r["name"]: r["category"] for r in catalog if r["category"]}
        display_names = {r["name"]: r["display_name"] for r in catalog}

        print("2. Tạo tài khoản demo...")
        user_ids = {}
        for acc in DEMO_ACCOUNTS:
            user_id = await conn.fetchval("SELECT id FROM users WHERE email = $1", acc["email"])
            if user_id is None:
                password_hash = bcrypt.hashpw(acc["password"].encode(), bcrypt.gensalt(10)).decode()
                async with conn.transaction():
                    user_id = await conn.fetchval(
                        "INSERT INTO users (email, password_hash, role, email_verified) "
                        "VALUES ($1, $2, $3, true) RETURNING id",
                        acc["email"], password_hash, acc["role"],
                    )
                    if acc["role"] == "candidate":
                        await conn.execute(
                            "INSERT INTO candidate_profiles (user_id, full_name, headline, location) "
                            "VALUES ($1, $2, $3, $4)",
                            user_id, acc["full_name"], acc.get("headline"), acc.get("location"),
                        )
                    elif acc["role"] == "recruiter":
                        await conn.execute(
                            "INSERT INTO recruiter_profiles (user_id, company_name, tax_code) "
                            "VALUES ($1, $2, $3)",
                            user_id, acc["company_name"], acc["tax_code"],
                        )
                print(f"   + {acc['role']:<9} {acc['email']} / {acc['password']}")
            user_ids[acc["email"]] = user_id

        print("3. Seeding JD mẫu + embedding...")
        for jd in SAMPLE_JDS:
            recruiter_id = user_ids[jd.get("recruiter", DEMO_RECRUITER)]
            exists = await conn.fetchval(
                "SELECT 1 FROM job_postings WHERE recruiter_id = $1 AND title = $2", recruiter_id, jd["title"]
            )
            if exists:
                # DB đã seed bằng bản trước (chưa có ngành nghề) -> bổ sung ngành cho tin cũ
                await conn.execute(
                    "UPDATE job_postings SET industry_code = $3 "
                    "WHERE recruiter_id = $1 AND title = $2 AND industry_code IS NULL",
                    recruiter_id, jd["title"], jd["industry"],
                )
                if jd["title"] == "Nhân viên Kinh doanh Phần mềm" and jd.get("recruiter", DEMO_RECRUITER) == DEMO_RECRUITER:
                    vector = embed_text(f"{jd['title']}\n{jd['description']}")
                    await conn.execute(
                        """UPDATE job_postings
                           SET description = $3, embedding = $4, status = 'open',
                               rejection_reason = NULL, updated_at = now()
                           WHERE recruiter_id = $1 AND title = $2
                             AND description LIKE '%ưu tiên nam%'
                             AND description LIKE '%ngoại hình ưa nhìn%'""",
                        recruiter_id, jd["title"], jd["description"], vector,
                    )
                continue
            vector = embed_text(f"{jd['title']}\n{jd['description']}")
            async with conn.transaction():
                job_id = await conn.fetchval(
                    """
                    INSERT INTO job_postings (recruiter_id, industry_code, title, description, location,
                                              employment_type, salary_min, salary_max, embedding, status)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                    RETURNING id
                    """,
                    recruiter_id, jd["industry"], jd["title"], jd["description"], jd["location"],
                    jd["employment_type"], jd["salary_min"], jd["salary_max"], vector, jd.get("status", "open"),
                )
                rows = [(job_id, skill_ids[s], True) for s in jd["required_skills"]]
                rows += [(job_id, skill_ids[s], False) for s in jd["optional_skills"] if s not in jd["required_skills"]]
                await conn.executemany(
                    "INSERT INTO jd_skills (job_posting_id, skill_id, is_required) VALUES ($1, $2, $3)", rows
                )
            print(f"   + [{INDUSTRIES[jd['industry']]}] {jd['title']} ({jd.get('status', 'open')})")

        print("4. Seeding CV mẫu + embedding + chấm điểm...")
        for cv in SAMPLE_CVS:
            user_id = user_ids[cv["email"]]
            if await conn.fetchval("SELECT 1 FROM cvs WHERE user_id = $1", user_id):
                continue
            text = cv["raw_text"]
            detected = extract_skills(text, list(skill_ids))
            vector = embed_text(text)
            scoring = score_cv(text, detected, skill_categories, len(catalog), display_names)
            async with conn.transaction():
                cv_id = await conn.fetchval(
                    """
                    INSERT INTO cvs (user_id, file_name, raw_text, embedding, total_score,
                                     criteria, suggestions, strengths, model_version)
                    VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9)
                    RETURNING id
                    """,
                    user_id, cv["file_name"], text, vector, scoring.total_score,
                    json.dumps(scoring.criteria), json.dumps(scoring.suggestions, ensure_ascii=False),
                    json.dumps(scoring.strengths, ensure_ascii=False), scoring.model_version,
                )
                await conn.executemany(
                    "INSERT INTO cv_skills (cv_id, skill_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
                    [(cv_id, skill_ids[s]) for s in detected],
                )
            print(f"   + {cv['file_name']}: {scoring.total_score}/100, kỹ năng: {detected}")

    await pool.close()
    print("\nSeed xong. Chạy smoke_test_matching.py để kiểm tra nhanh kết quả matching.")


if __name__ == "__main__":
    asyncio.run(seed())
