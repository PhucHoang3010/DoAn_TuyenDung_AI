"""
demo_app.py
-----------
Bản demo chạy trong bộ nhớ (không cần DB) cho phân tích CV và matching JD.

Dùng CHUNG logic với API: cv_scoring.score_cv (chấm điểm), embedding_service
(embedding chia đoạn + trích xuất kỹ năng), matching_service (công thức điểm),
nên cùng 1 CV sẽ ra cùng kết quả ở bản demo và bản web đầy đủ.

Lần chạy đầu tải model sentence-transformers (~470 MB), sau đó chạy offline được.
Chạy: streamlit run demo_app.py
"""

from html import escape

import config  # noqa: F401  (nạp .env)
import numpy as np
import streamlit as st

from cv_ingestion_service import extract_text, validate_file
from cv_scoring import SECTION_LABELS, analyze_cv, score_cv
from embedding_service import embed_text, extract_skills
from matching_service import ALPHA_SEMANTIC, ALPHA_SKILL, combine_scores, compute_skill_match
from seed_data import INDUSTRIES, SAMPLE_JDS, SAMPLE_SKILLS

DEMO_JDS = [jd for jd in SAMPLE_JDS if jd.get("status", "open") == "open"]
SKILL_CATEGORIES = {name: category for name, _, category in SAMPLE_SKILLS}
DISPLAY_NAMES = {name: display for name, display, _ in SAMPLE_SKILLS}

st.set_page_config(
    page_title="TalentMatch AI | Phân tích CV",
    page_icon="✦",
    layout="wide",
    initial_sidebar_state="collapsed",
)

st.markdown(
    """
    <style>
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap');

    :root {
        --ink: #172033;
        --muted: #718096;
        --line: #e8edf3;
        --teal: #087f78;
        --teal-dark: #05645f;
        --mint: #e8f7f3;
        --surface: #ffffff;
    }
    html, body, [class*="css"] {
        font-family: 'DM Sans', sans-serif;
        color: var(--ink);
    }
    .stApp {
        background:
            radial-gradient(ellipse at 8% 0%, rgba(196, 240, 229, .48), transparent 34%),
            #f6f8fb;
    }
    [data-testid="stHeader"] { background: transparent; }
    [data-testid="stMainBlockContainer"] {
        max-width: 1160px;
        padding-top: 1.6rem;
        padding-bottom: 3rem;
    }
    #MainMenu, footer { visibility: hidden; }
    .brand-row {
        display: flex;
        align-items: center;
        gap: 11px;
        margin: 0 0 2rem;
    }
    .brand-mark {
        width: 38px;
        height: 38px;
        display: grid;
        place-items: center;
        color: white;
        font-size: 20px;
        border-radius: 12px;
        background: linear-gradient(145deg, #0d9488, #075e59);
        box-shadow: 0 7px 18px rgba(8, 127, 120, .2);
    }
    .brand-name { font: 800 16px 'Manrope', sans-serif; letter-spacing: -.4px; }
    .brand-tag { color: var(--muted); font-size: 11px; margin-top: 1px; }
    .hero {
        position: relative;
        overflow: hidden;
        padding: 42px 46px;
        margin-bottom: 25px;
        border: 1px solid rgba(216, 232, 229, .85);
        border-radius: 24px;
        background: linear-gradient(115deg, #f0fbf8 0%, #ffffff 70%);
        box-shadow: 0 14px 38px rgba(37, 61, 77, .05);
    }
    .hero:after {
        content: "";
        position: absolute;
        width: 280px;
        height: 280px;
        right: -60px;
        top: -115px;
        border: 1px solid rgba(8, 127, 120, .11);
        border-radius: 50%;
        box-shadow: 0 0 0 32px rgba(8, 127, 120, .025), 0 0 0 68px rgba(8, 127, 120, .02);
    }
    .eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 6px 11px;
        color: var(--teal-dark);
        background: #dff5ee;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: .45px;
        text-transform: uppercase;
    }
    .hero h1 {
        position: relative;
        z-index: 1;
        max-width: 700px;
        margin: 17px 0 10px;
        font: 800 clamp(30px, 4vw, 45px)/1.12 'Manrope', sans-serif;
        letter-spacing: -1.8px;
        color: #152b35;
    }
    .hero p {
        position: relative;
        z-index: 1;
        max-width: 650px;
        margin: 0;
        color: #637781;
        font-size: 15px;
        line-height: 1.7;
    }
    .section-heading {
        margin: 0 0 5px;
        color: var(--ink);
        font: 750 20px 'Manrope', sans-serif;
        letter-spacing: -.45px;
    }
    .section-subtitle { margin: 0 0 18px; color: var(--muted); font-size: 13px; }
    .upload-shell, .panel {
        padding: 23px 25px;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: var(--surface);
        box-shadow: 0 7px 22px rgba(30, 48, 69, .035);
    }
    .upload-caption {
        margin-bottom: 14px;
        color: #475569;
        font-size: 13px;
        font-weight: 600;
    }
    [data-testid="stFileUploader"] section {
        padding: 20px 14px;
        border: 1.5px dashed #b7d9d1;
        border-radius: 14px;
        background: #f8fcfb;
    }
    [data-testid="stFileUploader"] section:hover { border-color: var(--teal); }
    [data-testid="stFileUploader"] button {
        border: 0;
        border-radius: 9px;
        color: white;
        background: var(--teal);
        font-weight: 700;
    }
    [data-testid="stFileUploader"] button:hover { background: var(--teal-dark); color: white; }
    .upload-hint { margin-top: 9px; color: #8a97a6; font-size: 11px; }
    .step-row { display: flex; gap: 9px; flex-wrap: wrap; margin-top: 17px; }
    .step-pill {
        color: #687889;
        border: 1px solid #e9eef2;
        background: #fff;
        border-radius: 999px;
        padding: 7px 11px;
        font-size: 11px;
        font-weight: 600;
    }
    .step-pill span { color: var(--teal); margin-right: 5px; }
    .result-banner {
        display: flex;
        align-items: center;
        gap: 11px;
        margin: 28px 0 15px;
    }
    .result-icon {
        display: grid;
        place-items: center;
        width: 36px;
        height: 36px;
        color: var(--teal);
        background: var(--mint);
        border-radius: 11px;
        font-size: 17px;
    }
    .result-title { font: 750 20px 'Manrope', sans-serif; letter-spacing: -.4px; }
    .result-sub { color: var(--muted); font-size: 12px; margin-top: 2px; }
    .score-card {
        height: 100%;
        padding: 21px 23px;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: white;
        box-shadow: 0 7px 22px rgba(30, 48, 69, .035);
    }
    .score-label { color: #788697; font-size: 12px; font-weight: 600; }
    .score-number {
        margin: 10px 0 3px;
        color: #132e37;
        font: 800 43px/1 'Manrope', sans-serif;
        letter-spacing: -2px;
    }
    .score-number small { color: #90a0aa; font: 600 15px 'DM Sans', sans-serif; letter-spacing: 0; }
    .score-note { color: var(--muted); font-size: 11px; }
    .skill-card {
        min-height: 100%;
        padding: 21px 23px;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: white;
        box-shadow: 0 7px 22px rgba(30, 48, 69, .035);
    }
    .card-kicker { color: #7b8998; font-size: 11px; font-weight: 700; letter-spacing: .5px; text-transform: uppercase; }
    .skill-chips { display: flex; gap: 7px; flex-wrap: wrap; margin-top: 14px; }
    .skill-chip {
        padding: 6px 10px;
        color: #08756e;
        border: 1px solid #d2eee7;
        background: #effaf7;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 600;
    }
    .empty-skill { margin-top: 13px; color: #8995a3; font-size: 13px; }
    .job-card {
        padding: 20px 22px;
        margin: 11px 0;
        border: 1px solid var(--line);
        border-radius: 17px;
        background: white;
        box-shadow: 0 6px 19px rgba(30, 48, 69, .035);
    }
    .job-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .job-title { color: #1b2b3e; font: 750 16px 'Manrope', sans-serif; }
    .job-meta { color: #7b8998; font-size: 11px; margin-top: 6px; }
    .match-badge {
        flex: 0 0 auto;
        padding: 7px 10px;
        color: #06756d;
        background: #e5f7f2;
        border-radius: 10px;
        font: 800 14px 'Manrope', sans-serif;
    }
    .job-description { color: #667585; font-size: 12px; line-height: 1.65; margin: 13px 0; }
    .match-track { height: 5px; overflow: hidden; border-radius: 99px; background: #edf1f4; }
    .match-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, #17a68f, #087f78); }
    .match-breakdown { color: #82909e; font-size: 10px; margin-top: 7px; }
    .job-skills { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
    .job-skill {
        padding: 5px 8px;
        border-radius: 7px;
        font-size: 10px;
        font-weight: 600;
    }
    .job-skill.good { color: #137260; background: #eaf7f2; }
    .job-skill.missing { color: #9a6a23; background: #fff5e2; }
    .recommendation {
        padding: 13px 15px;
        margin: 8px 0;
        border: 1px solid #f0e8d8;
        border-radius: 12px;
        background: #fffdf8;
        color: #596675;
        font-size: 12px;
        line-height: 1.55;
    }
    .recommendation strong { color: #98702f; margin-right: 7px; }
    .fine-print { color: #8995a3; font-size: 11px; line-height: 1.6; }
    .insight-card {
        padding: 17px 19px;
        margin: 8px 0;
        border: 1px solid var(--line);
        border-radius: 14px;
        background: white;
    }
    .insight-title { color: #233247; font-size: 13px; font-weight: 700; }
    .insight-body { color: #647386; font-size: 12px; line-height: 1.65; margin-top: 6px; }
    .signal-good { color: #08756d; }
    .signal-warn { color: #a56b17; }
    .evidence-box {
        padding: 14px 16px;
        margin: 8px 0;
        border-left: 3px solid #0d9488;
        border-radius: 0 10px 10px 0;
        background: #f0faf7;
        color: #4c6170;
        font-size: 12px;
        line-height: 1.65;
    }
    .criterion-card {
        height: 100%;
        padding: 15px 14px;
        border: 1px solid var(--line);
        border-radius: 14px;
        background: #fff;
    }
    .criterion-value { color: #19343c; font: 800 22px 'Manrope', sans-serif; }
    .criterion-label { min-height: 32px; margin-top: 5px; color: #667585; font-size: 10px; line-height: 1.45; }
    .status-pill {
        display: inline-block;
        padding: 5px 9px;
        color: #08756d;
        background: #e5f7f2;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
    }
    .status-pill.review { color: #9a6a23; background: #fff5e2; }
    .report-intro {
        padding: 15px 18px;
        border: 1px solid #d8ebe6;
        border-radius: 14px;
        background: linear-gradient(110deg, #effaf7, #fff);
        color: #506576;
        font-size: 12px;
        line-height: 1.65;
    }
    div[data-testid="stSlider"] { padding: 0 2px; }
    @media (max-width: 700px) {
        [data-testid="stMainBlockContainer"] { padding: 1rem 1rem 2rem; }
        .hero { padding: 30px 24px; }
        .upload-shell, .panel { padding: 18px; }
    }
    </style>
    """,
    unsafe_allow_html=True,
)


def cosine_sim(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))


def money_range(minimum: int, maximum: int) -> str:
    return f"{minimum / 1_000_000:.0f}–{maximum / 1_000_000:.0f} triệu/tháng"


@st.cache_resource(show_spinner="Đang chuẩn bị mô hình matching lần đầu...")
def load_jobs_with_embeddings():
    """Sinh sẵn embedding cho JD mẫu, cache lại để không tính lại mỗi lần."""
    jobs = []
    for jd in DEMO_JDS:
        # embed tiêu đề + mô tả, giống endpoint /jobs/{id}/index của API
        jobs.append({**jd, "embedding": np.array(embed_text(f"{jd['title']}\n{jd['description']}"))})
    skill_names = [name for name, _, _ in SAMPLE_SKILLS]
    return jobs, skill_names


st.markdown(
    """
    <div class="brand-row">
      <div class="brand-mark">✦</div>
      <div><div class="brand-name">TalentMatch<span style="color:#087f78"> AI</span></div>
      <div class="brand-tag">SMART CAREER, BETTER MATCH</div></div>
    </div>
    <section class="hero">
      <div class="eyebrow">✦ AI CAREER ASSISTANT</div>
      <h1>CV tốt hơn bắt đầu từ<br>một góc nhìn mới.</h1>
      <p>Phân tích hồ sơ của bạn, khám phá kỹ năng nổi bật và tìm những công việc phù hợp bằng AI ngữ nghĩa.</p>
    </section>
    """,
    unsafe_allow_html=True,
)

st.markdown(
    """
    <div class="section-heading">Khám phá hồ sơ của bạn</div>
    <div class="section-subtitle">Tải CV lên để nhận phân tích và gợi ý công việc phù hợp.</div>
    """,
    unsafe_allow_html=True,
)
with st.container(border=True):
    st.markdown('<div class="upload-caption">Tải CV của bạn lên đây</div>', unsafe_allow_html=True)
    uploaded = st.file_uploader(
        "Chọn CV PDF hoặc DOCX",
        type=["pdf", "docx"],
        label_visibility="collapsed",
    )
    st.markdown(
        '<div class="upload-hint">Hỗ trợ PDF, DOCX · Tối đa 5 MB · Hồ sơ chỉ được xử lý trong phiên demo</div>',
        unsafe_allow_html=True,
    )

st.markdown(
    """
    <div class="step-row">
      <div class="step-pill"><span>01</span>Đọc nội dung CV</div>
      <div class="step-pill"><span>02</span>Nhận diện kỹ năng</div>
      <div class="step-pill"><span>03</span>Đối sánh công việc</div>
    </div>
    """,
    unsafe_allow_html=True,
)

if uploaded is None:
    st.markdown(
        """
        <div style="height:18px"></div>
        <div class="fine-print">Bản demo sử dụng dữ liệu công việc mẫu chạy trong bộ nhớ, không cần tài khoản hay cơ sở dữ liệu.</div>
        """,
        unsafe_allow_html=True,
    )
    st.stop()

file_bytes = uploaded.read()
try:
    validate_file(file_bytes, uploaded.name)
    cv_text = extract_text(file_bytes, uploaded.name)
except ValueError as exc:
    # extract_text đã quy mọi lỗi file hỏng/có mật khẩu/scan ảnh về ValueError có thông báo dễ hiểu
    st.error(f"Không thể đọc CV: {exc}")
    st.stop()

jobs, skill_names = load_jobs_with_embeddings()
detected_skills = extract_skills(cv_text, skill_names)
analysis = analyze_cv(cv_text, detected_skills, SKILL_CATEGORIES, len(SAMPLE_SKILLS), DISPLAY_NAMES)
scoring = score_cv(cv_text, detected_skills, SKILL_CATEGORIES, len(SAMPLE_SKILLS), DISPLAY_NAMES)
# điểm/gợi ý lấy từ score_cv (giống hệt API); analyze_cv chỉ dùng cho phần hiển thị tín hiệu chi tiết
analysis.update(
    total_score=scoring.total_score,
    criteria=scoring.criteria,
    recommendations=scoring.suggestions,
)
cv_vector = np.array(embed_text(cv_text))

st.markdown(
    """
    <div class="result-banner">
      <div class="result-icon">✦</div>
      <div><div class="result-title">Bản phân tích của bạn</div>
      <div class="result-sub">Kết quả được tạo từ nội dung CV vừa tải lên</div></div>
    </div>
    """,
    unsafe_allow_html=True,
)

results = []
for job in jobs:
    semantic_score = max(0.0, min(1.0, cosine_sim(cv_vector, job["embedding"])))
    skill_score, matched, missing = compute_skill_match(
        detected_skills, job["required_skills"], job["optional_skills"]
    )
    final_score = combine_scores(semantic_score, skill_score)

    results.append((final_score, job, semantic_score, skill_score, matched, missing))

results.sort(key=lambda result: result[0], reverse=True)

overview_tab, detail_tab, match_tab, text_tab = st.tabs(
    ["Tổng quan", "Phân tích chi tiết", "So khớp công việc", "Văn bản CV"]
)

criteria_labels = {
    "completeness": "Độ đầy đủ",
    "clarity": "Bằng chứng & cách diễn đạt",
    "keyword_density": "Kỹ năng nhận diện",
    "ats_format": "Cấu trúc văn bản",
    "consistency": "Mốc thời gian & số liệu",
}

with overview_tab:
    metric = analysis["metrics"]
    score = analysis["total_score"]
    if score >= 80:
        report_summary = "Nhiều tín hiệu nền tảng đã có trong CV. Tập trung tinh chỉnh nội dung theo từng vị trí và tăng minh chứng kết quả."
    elif score >= 60:
        report_summary = "CV đã có một số nền tảng tốt; có thể nâng chất lượng bằng cách bổ sung các mục còn thiếu và mô tả kết quả cụ thể hơn."
    else:
        report_summary = "Bản trích xuất hiện còn thiếu một số tín hiệu cơ bản. Hãy kiểm tra nội dung được đọc và ưu tiên bổ sung cấu trúc, kinh nghiệm, kỹ năng."

    st.markdown(
        f'<div class="report-intro"><strong>Tóm tắt:</strong> {escape(report_summary)} '
        "Điểm này là chỉ báo dựa trên quy tắc minh bạch của bản demo, không dự đoán kết quả tuyển dụng.</div>",
        unsafe_allow_html=True,
    )
    st.markdown("<div style='height:14px'></div>", unsafe_allow_html=True)
    score_col, signal_col = st.columns([0.8, 1.7], gap="medium")
    with score_col:
        score_percent = max(0, min(100, int(score)))
        st.markdown(
            f"""
            <div class="score-card">
              <div class="score-label">ĐIỂM PHÂN TÍCH THAM KHẢO</div>
              <div class="score-number">{score}<small> / 100</small></div>
              <div class="score-note">Tổng 5 nhóm tín hiệu; không phải xác suất được tuyển.</div>
              <div style="height:11px"></div>
              <div class="match-track"><div class="match-fill" style="width:{score_percent}%"></div></div>
            </div>
            """,
            unsafe_allow_html=True,
        )
    with signal_col:
        st.markdown("#### Tóm tắt tín hiệu trong CV")
        m1, m2, m3, m4 = st.columns(4)
        m1.metric("Số từ", metric["word_count"])
        m2.metric("Kỹ năng nhận diện", metric["skills_count"])
        m3.metric("Dấu hiệu số liệu", metric["numeric_count"])
        m4.metric("Gạch đầu dòng", metric["bullet_count"])
        contact = []
        if metric["email_found"]:
            contact.append("email")
        if metric["phone_found"]:
            contact.append("số điện thoại")
        if metric["links_found"]:
            contact.append("liên kết hồ sơ")
        st.caption("Liên hệ nhận diện được: " + (", ".join(contact) if contact else "chưa thấy email/số điện thoại/liên kết phổ biến"))

    st.markdown("#### Điểm theo 5 tiêu chí")
    criterion_columns = st.columns(5, gap="small")
    for column, (key, value) in zip(criterion_columns, analysis["criteria"].items()):
        column.markdown(
            f"""
            <div class="criterion-card">
              <div class="criterion-value">{value}<span style="color:#91a0aa;font-size:11px"> / 20</span></div>
              <div class="criterion-label">{escape(criteria_labels[key])}</div>
              <div style="height:8px"></div>
              <div class="match-track"><div class="match-fill" style="width:{max(0, min(100, value * 5))}%"></div></div>
            </div>
            """,
            unsafe_allow_html=True,
        )

    strong_col, improve_col = st.columns(2, gap="medium")
    with strong_col:
        st.markdown("#### Điểm mạnh / tín hiệu tốt")
        for strength in analysis["strengths"]:
            st.markdown(
                f'<div class="insight-card"><div class="insight-body"><span class="signal-good">●</span> &nbsp;{escape(strength)}</div></div>',
                unsafe_allow_html=True,
            )
    with improve_col:
        st.markdown("#### Cơ hội cải thiện")
        weakest_criteria = sorted(analysis["criteria"].items(), key=lambda item: item[1])[:2]
        for key, value in weakest_criteria:
            st.markdown(
                f'<div class="insight-card"><div class="insight-title">{escape(criteria_labels[key])} · {value}/20</div>'
                f'<div class="insight-body">{escape(analysis["observations"][key])}</div></div>',
                unsafe_allow_html=True,
            )
        for index, suggestion in enumerate(analysis["recommendations"][:3], start=1):
            st.markdown(
                f'<div class="recommendation"><strong>{index:02d}</strong>{escape(suggestion)}</div>',
                unsafe_allow_html=True,
            )
        if len(analysis["recommendations"]) > 3:
            with st.expander(f"Xem thêm {len(analysis['recommendations']) - 3} gợi ý"):
                for suggestion in analysis["recommendations"][3:]:
                    st.markdown(f"- {escape(suggestion)}")

    with st.expander("Cách đọc điểm tham khảo"):
        st.markdown(
            "- Mỗi tiêu chí tối đa 20 điểm; tổng tối đa 100.\n"
            "- Điểm phản ánh các dấu hiệu văn bản trích xuất được, không đánh giá sự thật của thông tin hay bố cục trực quan.\n"
            "- Danh mục kỹ năng nhỏ và các JD mẫu có thể chưa đại diện cho thị trường tuyển dụng."
        )

with detail_tab:
    st.markdown("#### Điểm theo từng tiêu chí")
    st.caption("Điểm được tính từ các dấu hiệu hiển thị bên dưới; mở rộng mỗi tiêu chí để xem căn cứ.")
    for key, value in analysis["criteria"].items():
        with st.expander(f"{criteria_labels[key]} — {value}/20"):
            st.progress(max(0, min(20, value)) / 20)
            st.write(analysis["observations"][key])

    st.markdown("#### Cấu trúc mục nhận diện trong CV")
    st.caption("Đây là nhận diện theo tiêu đề trong phần văn bản trích xuất; không kết luận mục đó đầy đủ hay đúng nội dung.")
    for section, label in SECTION_LABELS.items():
        hits = analysis["sections"][section]
        if section == "contact" and not hits and (metric["email_found"] or metric["phone_found"]):
            hits = ["Nhận diện được email/số điện thoại trong nội dung"]
        status = "Đã nhận diện" if hits else "Chưa nhận diện"
        st.markdown(
            f'<div class="insight-card"><div class="insight-title">{escape(label)} '
            f'<span class="{"signal-good" if hits else "signal-warn"}">· {status}</span></div>'
            f'<div class="insight-body">{escape("; ".join(hits[:2]) if hits else "Không thấy tiêu đề mục rõ ràng trong văn bản được trích xuất.")}</div></div>',
            unsafe_allow_html=True,
        )

    st.markdown("#### Gợi ý chỉnh sửa có thể áp dụng")
    for index, suggestion in enumerate(analysis["recommendations"], start=1):
        st.markdown(
            f'<div class="recommendation"><strong>{index:02d}</strong>{escape(suggestion)}</div>',
            unsafe_allow_html=True,
        )

with match_tab:
    st.markdown("#### Công việc mẫu phù hợp với hồ sơ")
    st.caption("Điểm match kết hợp độ tương đồng ngữ nghĩa và mức phủ kỹ năng bắt buộc/tùy chọn; danh sách JD hiện là dữ liệu mẫu.")
    comparison_rows = [
        {
            "Vị trí": job["title"],
            "Ngành": INDUSTRIES.get(job["industry"], ""),
            "Địa điểm": job["location"],
            "Mức phù hợp": f"{max(0, min(100, round(final_score * 100)))}%",
            "Kỹ năng trùng": len(matched),
            "Kỹ năng bắt buộc thiếu": ", ".join(sorted(missing)) or "Không có",
        }
        for final_score, job, _, _, matched, missing in results
    ]
    st.dataframe(comparison_rows, hide_index=True, use_container_width=True)
    threshold = st.slider("Ngưỡng phù hợp tối thiểu", 0, 100, 40, step=5, format="%d%%") / 100
    filtered_results = [result for result in results if result[0] >= threshold]
    if not filtered_results:
        st.info("Chưa có vị trí nào đạt ngưỡng này. Hạ ngưỡng hoặc bổ sung kỹ năng/kinh nghiệm vào CV.")

    for final_score, job, semantic_score, skill_score, matched, missing in filtered_results:
        match_percent = max(0, min(100, round(final_score * 100)))
        matched_html = "".join(
            f'<span class="job-skill good">✓ {escape(DISPLAY_NAMES.get(skill, skill))}</span>'
            for skill in sorted(matched)
        )
        missing_html = "".join(
            f'<span class="job-skill missing">+ {escape(DISPLAY_NAMES.get(skill, skill))}</span>'
            for skill in sorted(missing)
        )
        st.markdown(
            f"""
            <article class="job-card">
              <div class="job-top">
                <div>
                  <div class="job-title">{escape(job["title"])}</div>
                  <div class="job-meta">{escape(INDUSTRIES.get(job["industry"], ""))} &nbsp; · &nbsp; ⌖ {escape(job["location"])} &nbsp; · &nbsp; ◷ {money_range(job["salary_min"], job["salary_max"])}</div>
                </div>
                <div class="match-badge">{match_percent}% match</div>
              </div>
              <div class="job-description">{escape(job["description"])}</div>
              <div class="match-track"><div class="match-fill" style="width:{match_percent}%"></div></div>
              <div class="match-breakdown">Ngữ nghĩa {semantic_score * 100:.0f}% &nbsp;·&nbsp; Kỹ năng {skill_score * 100:.0f}%</div>
              <div class="job-skills">{matched_html}{missing_html}</div>
            </article>
            """,
            unsafe_allow_html=True,
        )
        with st.expander(f"Vì sao hồ sơ được ghép với {job['title']}?"):
            st.write(f"**Kỹ năng trùng:** {', '.join(sorted(matched)) if matched else 'Chưa phát hiện kỹ năng trùng trong danh mục.'}")
            st.write(f"**Kỹ năng bắt buộc còn thiếu:** {', '.join(sorted(missing)) if missing else 'Không còn kỹ năng bắt buộc nào bị thiếu theo danh mục demo.'}")
            st.write(f"**Ý nghĩa điểm:** ngữ nghĩa {semantic_score * 100:.1f}% và kỹ năng {skill_score * 100:.1f}%; điểm tổng dùng trọng số {ALPHA_SEMANTIC:.0%}/{ALPHA_SKILL:.0%}.")
            if missing:
                st.info("Nếu bạn thực sự có các kỹ năng còn thiếu, hãy đưa chúng vào phần kinh nghiệm/dự án kèm minh chứng; không nên chỉ thêm từ khóa.")

with text_tab:
    st.markdown("#### Nội dung đã trích xuất")
    st.caption("Dùng phần này để kiểm tra PDF/DOCX có được đọc đầy đủ không. Nếu lỗi dấu, mất dòng hoặc thiếu trang, hãy sửa file gốc rồi xuất lại.")
    st.text_area("Văn bản CV", value=cv_text, height=420, label_visibility="collapsed")
    st.markdown(
        f'<div class="evidence-box">Đã trích xuất khoảng <strong>{metric["word_count"]}</strong> từ từ file '
        f'<strong>{escape(uploaded.name)}</strong>. Điểm phân tích dựa trên văn bản này, không đọc được nội dung nằm trong ảnh scan.</div>',
        unsafe_allow_html=True,
    )

st.markdown(
    f"""
    <div style="height:22px"></div>
    <div class="fine-print">
      Đây là bản demo: điểm CV dựa trên phương pháp chấm "{escape(scoring.model_version)}" và nhận diện kỹ năng theo danh mục nhỏ; vị trí tuyển dụng là dữ liệu mẫu.
      Phân tích ATS chỉ kiểm tra văn bản trích xuất, không đánh giá bố cục trực quan hay xác minh tính chính xác của thông tin.
    </div>
    """,
    unsafe_allow_html=True,
)
