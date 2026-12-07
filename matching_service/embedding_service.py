"""
embedding_service.py
---------------------
Chịu trách nhiệm:
1. Sinh vector embedding cho văn bản (CV hoặc JD) bằng model open-source đa ngôn ngữ.
2. Trích xuất & chuẩn hoá danh sách kỹ năng từ văn bản, map về skill_id dùng chung.

Model: paraphrase-multilingual-MiniLM-L12-v2 (384 chiều)
Lý do chọn: hỗ trợ tiếng Việt, chạy được trên CPU (phù hợp demo đồ án),
không tốn chi phí API như OpenAI.

Lưu ý quan trọng: model này chỉ đọc tối đa `max_seq_length` = 128 token mỗi lần.
Nếu đưa nguyên CV vào, phần sau token thứ 128 (kinh nghiệm, kỹ năng...) bị CẮT BỎ
và embedding chỉ phản ánh phần đầu CV (tên, liên hệ). Vì vậy embed_text() chia
văn bản thành nhiều đoạn vừa với giới hạn token, embed từng đoạn rồi lấy trung
bình có trọng số (theo số từ) và chuẩn hoá lại.
"""

from __future__ import annotations

import os
import re
import unicodedata
from functools import lru_cache
from typing import Callable, Sequence

import numpy as np

MODEL_NAME = os.getenv("EMBEDDING_MODEL", "paraphrase-multilingual-MiniLM-L12-v2")
EMBEDDING_DIM = 384          # phải khớp VECTOR(384) trong db/schema.sql
MAX_CHUNKS = 48              # chặn trên chi phí CPU cho văn bản rất dài (~6000 token)


@lru_cache(maxsize=1)
def get_model():
    """Load model một lần duy nhất (singleton), tránh load lại mỗi request.

    Import trễ để các phần không cần model (unit test, trích xuất kỹ năng)
    không phải nạp torch.
    """
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer(MODEL_NAME)


def chunk_text(
    text: str,
    count_tokens: Callable[[list[str]], list[int]],
    max_tokens: int,
) -> list[str]:
    """
    Chia văn bản thành các đoạn liên tiếp, mỗi đoạn <= max_tokens token
    (đếm bằng tokenizer thật của model, không ước lượng theo số từ).
    """
    words = text.split()
    if not words:
        return []
    lengths = count_tokens(words)

    chunks: list[str] = []
    current: list[str] = []
    current_len = 0
    for word, n_tokens in zip(words, lengths):
        if current and current_len + n_tokens > max_tokens:
            chunks.append(" ".join(current))
            current, current_len = [], 0
        current.append(word)
        current_len += n_tokens
    if current:
        chunks.append(" ".join(current))
    return chunks


def _pool_chunk_vectors(vectors: np.ndarray, weights: Sequence[float]) -> np.ndarray:
    """Trung bình có trọng số các vector đoạn rồi chuẩn hoá L2 (để dùng cosine)."""
    w = np.asarray(weights, dtype=np.float64)
    pooled = (np.asarray(vectors, dtype=np.float64) * w[:, None]).sum(axis=0) / w.sum()
    norm = np.linalg.norm(pooled)
    return pooled / norm if norm > 0 else pooled


def embed_text(text: str) -> list[float]:
    """
    Sinh embedding cho một văn bản CV/JD (độ dài bất kỳ).
    Trả về list[float] độ dài 384, đã normalize để dùng cosine similarity.
    """
    if not text or not text.strip():
        raise ValueError("Văn bản đầu vào rỗng, không thể sinh embedding")

    model = get_model()
    tokenizer = model.tokenizer
    # trừ 2 token đặc biệt [CLS]/[SEP] mà model tự thêm vào mỗi đoạn
    max_tokens = max(16, int(model.max_seq_length or 128) - 2)

    def count_tokens(words: list[str]) -> list[int]:
        encoded = tokenizer(words, add_special_tokens=False)["input_ids"]
        return [max(1, len(ids)) for ids in encoded]

    chunks = chunk_text(text, count_tokens, max_tokens)[:MAX_CHUNKS]
    vectors = model.encode(chunks, normalize_embeddings=True, batch_size=32)
    pooled = _pool_chunk_vectors(vectors, [len(c.split()) for c in chunks])
    return pooled.astype(np.float32).tolist()


def embed_batch(texts: Sequence[str]) -> list[list[float]]:
    """Sinh embedding hàng loạt — dùng khi re-index nhiều JD/CV cùng lúc."""
    return [embed_text(t) for t in texts]


# ------------------------------------------------------------------
# Chuẩn hoá & trích xuất kỹ năng
# ------------------------------------------------------------------

# Bảng đồng nghĩa: cách viết thường gặp -> tên chuẩn trong bảng `skills`.
# Key viết ở dạng ĐÃ chuẩn hoá (chữ thường, không dấu).
# Không dùng alias quá ngắn/dễ nhầm như "ts" ("TS." = Tiến sĩ trong CV tiếng Việt).
SKILL_ALIASES: dict[str, str] = {
    "reactjs": "react", "react.js": "react", "react js": "react",
    "nodejs": "node.js", "node js": "node.js", "node": "node.js",
    "postgres": "postgresql", "psql": "postgresql", "postgre": "postgresql",
    "vuejs": "vue", "vue.js": "vue", "vue js": "vue",
    "js": "javascript", "es6": "javascript",
    "html5": "html", "css3": "css",
    "springboot": "spring-boot",
    "rest api": "rest-api", "restful": "rest-api", "restful api": "rest-api", "rest apis": "rest-api",
    "machine learning": "machine-learning", "ml": "machine-learning", "hoc may": "machine-learning",
    "deep learning": "deep-learning", "hoc sau": "deep-learning",
    "xu ly ngon ngu tu nhien": "nlp", "natural language processing": "nlp",
    "amazon web services": "aws",
    "scrum": "agile",
    "k8s": "kubernetes",
    "ci/cd": "ci-cd", "cicd": "ci-cd",
    "power bi": "power-bi", "powerbi": "power-bi",
    "giao tiep": "communication", "ky nang giao tiep": "communication",
    "lam viec nhom": "teamwork",
    "tieng anh": "english",
    "presentation": "thuyet-trinh", "public speaking": "thuyet-trinh",
    "team player": "teamwork",
    "problem solving": "giai-quyet-van-de", "problem-solving": "giai-quyet-van-de",
    "project management": "quan-ly-du-an", "project manager": "quan-ly-du-an", "pmp": "quan-ly-du-an",
    "leadership": "lanh-dao", "quan ly doi nhom": "lanh-dao", "truong nhom": "lanh-dao",
    "japanese": "tieng-nhat", "jlpt": "tieng-nhat",
    "chinese": "tieng-trung", "hsk": "tieng-trung",
    "korean": "tieng-han", "topik": "tieng-han",
    "ms office": "tin-hoc-van-phong", "microsoft office": "tin-hoc-van-phong",
    "word": "tin-hoc-van-phong", "powerpoint": "tin-hoc-van-phong",
    # CNTT (bổ sung từ CV thật trong bộ Kaggle)
    "c#": "csharp", "c sharp": "csharp", "c++": "cpp",
    "network administration": "quan-tri-mang", "cisco": "quan-tri-mang", "ccna": "quan-tri-mang",
    "tcp/ip": "quan-tri-mang", "active directory": "quan-tri-mang",
    "help desk": "ho-tro-ky-thuat", "helpdesk": "ho-tro-ky-thuat", "technical support": "ho-tro-ky-thuat",
    "it support": "ho-tro-ky-thuat",
    # Marketing
    "marketing online": "digital-marketing", "online marketing": "digital-marketing",
    "content creation": "content-marketing", "content strategy": "content-marketing",
    "content strategist": "content-marketing", "content writing": "content-marketing",
    "viet content": "content-marketing", "content writer": "content-marketing",
    "social media marketing": "digital-marketing", "social media": "digital-marketing",
    "public relations": "quan-he-cong-chung", "media relations": "quan-he-cong-chung",
    "press release": "quan-he-cong-chung", "truyen thong bao chi": "quan-he-cong-chung",
    "fb ads": "facebook-ads", "facebook ad": "facebook-ads", "quang cao facebook": "facebook-ads",
    "adwords": "google-ads", "google adwords": "google-ads", "quang cao google": "google-ads",
    "ga4": "google-analytics",
    "copywriter": "copywriting",
    # Kinh doanh – Chăm sóc khách hàng
    "sales": "ban-hang", "tu van ban hang": "ban-hang",
    "business development": "phat-trien-kinh-doanh", "lead generation": "phat-trien-kinh-doanh",
    "account management": "phat-trien-kinh-doanh", "salesforce": "crm",
    "negotiation": "dam-phan", "thuong luong": "dam-phan",
    "cskh": "cham-soc-khach-hang", "customer service": "cham-soc-khach-hang",
    # Kế toán – Tài chính
    "hach toan": "ke-toan", "accounting": "ke-toan", "bookkeeping": "ke-toan",
    "accounts payable": "ke-toan", "accounts receivable": "ke-toan", "general ledger": "ke-toan",
    "financial statements": "bao-cao-tai-chinh", "financial reporting": "bao-cao-tai-chinh",
    "financial analysis": "phan-tich-tai-chinh", "financial modeling": "phan-tich-tai-chinh",
    "budgeting": "phan-tich-tai-chinh", "forecasting": "phan-tich-tai-chinh",
    "auditing": "kiem-toan",
    "khai thue": "ke-khai-thue", "quyet toan thue": "ke-khai-thue",
    "bctc": "bao-cao-tai-chinh",
    "audit": "kiem-toan",
    # Nhân sự
    "chuyen vien tuyen dung": "tuyen-dung-nhan-su", "phu trach tuyen dung": "tuyen-dung-nhan-su",
    "recruitment": "tuyen-dung-nhan-su", "talent acquisition": "tuyen-dung-nhan-su",
    "recruiting": "tuyen-dung-nhan-su", "onboarding": "tuyen-dung-nhan-su",
    "c&b": "cb-luong-thuong", "tinh luong": "cb-luong-thuong", "luong thuong": "cb-luong-thuong",
    "payroll": "cb-luong-thuong", "benefits administration": "cb-luong-thuong",
    "employment law": "luat-lao-dong", "labor law": "luat-lao-dong",
    # Pháp lý
    "legal research": "phap-ly", "litigation": "phap-ly", "paralegal": "phap-ly",
    "contract drafting": "phap-ly", "soan thao hop dong": "phap-ly", "tu van phap ly": "phap-ly",
    # Thiết kế
    "ui/ux": "ui-ux", "ux/ui": "ui-ux",
    "premiere": "dung-video", "after effects": "dung-video", "capcut": "dung-video", "edit video": "dung-video",
    # Logistics – Xuất nhập khẩu
    "xnk": "xuat-nhap-khau", "import export": "xuat-nhap-khau", "import-export": "xuat-nhap-khau",
    "thu tuc hai quan": "khai-bao-hai-quan", "hai quan dien tu": "khai-bao-hai-quan",
    "khai hai quan": "khai-bao-hai-quan",
    "kho van": "quan-ly-kho", "thu kho": "quan-ly-kho",
    "inventory management": "quan-ly-kho", "inventory control": "quan-ly-kho",
    "procurement": "mua-hang", "purchasing": "mua-hang",
    # Sản xuất – Kỹ thuật
    "auto cad": "autocad", "solid works": "solidworks",
    "qa/qc": "qa-qc", "qc": "qa-qc", "kiem soat chat luong": "qa-qc", "quan ly chat luong": "qa-qc",
    "iso": "iso-9001", "5s": "lean", "kaizen": "lean", "continuous improvement": "lean",
    "osha": "an-toan-lao-dong", "workplace safety": "an-toan-lao-dong", "hse": "an-toan-lao-dong",
    "preventive maintenance": "bao-tri-thiet-bi", "equipment maintenance": "bao-tri-thiet-bi",
    "aircraft maintenance": "bao-tri-thiet-bi", "bao duong thiet bi": "bao-tri-thiet-bi",
    # Giáo dục – Y tế – Du lịch
    "day hoc": "giang-day", "teaching": "giang-day", "tutoring": "giang-day", "giao an": "soan-giao-an",
    "lesson planning": "soan-giao-an", "lesson plans": "soan-giao-an", "lesson plan": "soan-giao-an",
    "curriculum development": "soan-giao-an",
    "nursing": "dieu-duong", "registered nurse": "dieu-duong",
    "cham soc nguoi benh": "cham-soc-benh-nhan", "patient care": "cham-soc-benh-nhan", "pharmacist": "duoc-si",
    "cpr": "so-cap-cuu", "first aid": "so-cap-cuu", "bls": "so-cap-cuu",
    "emr": "ho-so-benh-an-dien-tu", "ehr": "ho-so-benh-an-dien-tu",
    "electronic health record": "ho-so-benh-an-dien-tu", "electronic medical record": "ho-so-benh-an-dien-tu",
    "culinary": "nau-an", "cooking": "nau-an", "food preparation": "nau-an", "menu planning": "nau-an",
    "che bien mon an": "nau-an", "dau bep": "nau-an",
    "food safety": "an-toan-thuc-pham", "haccp": "an-toan-thuc-pham", "servsafe": "an-toan-thuc-pham",
    "ve sinh an toan thuc pham": "an-toan-thuc-pham",
    "receptionist": "le-tan", "front desk": "le-tan",
    "bartender": "pha-che", "barista": "pha-che",
    "tour guide": "huong-dan-du-lich", "huong dan vien": "huong-dan-du-lich",
}


def normalize_text(text: str) -> str:
    """Chữ thường, bỏ dấu tiếng Việt (kể cả 'đ'), gộp khoảng trắng."""
    text = text.lower().replace("đ", "d")
    text = unicodedata.normalize("NFKD", text)
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", text).strip()


def normalize_skill(raw: str) -> str:
    """Chuẩn hoá 1 chuỗi kỹ năng thô về tên chuẩn (map qua bảng đồng nghĩa nếu có)."""
    text = normalize_text(raw)
    return SKILL_ALIASES.get(text, text)


def skill_surface_forms(skill: str) -> set[str]:
    """Mọi cách viết có thể xuất hiện trong văn bản của 1 kỹ năng chuẩn."""
    forms = {skill, skill.replace("-", " ")}
    forms.update(alias for alias, canonical in SKILL_ALIASES.items() if canonical == skill)
    return {f for f in forms if f}


def _form_pattern(form: str) -> re.Pattern[str]:
    # Không dùng \b: \b hỏng với kỹ năng chứa ký tự đặc biệt (c++, c#, node.js).
    # Chặn trước bằng chữ/số/dấu chấm để "js" không khớp trong "node.js",
    # "sql" không khớp trong "postgresql".
    return re.compile(r"(?<![\w.])" + re.escape(form) + r"(?!\w)")


def extract_skills(text: str, known_skills: Sequence[str]) -> list[str]:
    """
    Trích xuất kỹ năng xuất hiện trong văn bản dựa trên danh mục `known_skills`
    (tên đã chuẩn hoá, lấy từ bảng skills trong DB). Cách tiếp cận rule-based
    có bảng đồng nghĩa; có thể nâng cấp bằng NER model nếu muốn.

    Ví dụ: "Machine Learning, REST API, ReactJS" -> ["machine-learning", "rest-api", "react"]
    """
    normalized = normalize_text(text)
    found = []
    for skill in known_skills:
        if any(_form_pattern(form).search(normalized) for form in skill_surface_forms(skill)):
            found.append(skill)
    return found
