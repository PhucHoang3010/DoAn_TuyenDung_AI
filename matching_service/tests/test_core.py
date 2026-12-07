"""
Unit test cho các phần không cần DB/model: trích xuất kỹ năng, chấm điểm,
chia đoạn embedding, công thức matching, kiểm tra file.
Chạy: pytest   (trong thư mục matching_service)
"""

import io

import numpy as np
import pytest

from cv_ingestion_service import extract_text, validate_file
from cv_scoring import (
    analyze_cv,
    find_metric_evidence,
    find_phone_numbers,
    parse_llm_scores,
    score_cv,
)
from embedding_service import _pool_chunk_vectors, chunk_text, extract_skills, normalize_skill
from matching_service import combine_scores, compute_skill_match
from seed_data import SAMPLE_CVS, SAMPLE_SKILLS

CATALOG = [name for name, _, _ in SAMPLE_SKILLS]
CATEGORIES = {name: category for name, _, category in SAMPLE_SKILLS}


# ---------------------------------------------------------------- kỹ năng

@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Kinh nghiệm Machine Learning, NLP, Python", {"machine-learning", "nlp", "python"}),
        ("Thiết kế REST API với FastAPI", {"rest-api", "fastapi"}),
        ("Frontend ReactJS, NodeJS, Postgres", {"react", "node.js", "postgresql"}),
        ("Có kiến thức học máy và xử lý ngôn ngữ tự nhiên", {"machine-learning", "nlp"}),
        ("HTML5, CSS3, CI/CD, k8s", {"html", "css", "ci-cd", "kubernetes"}),
        ("Kỹ năng giao tiếp, làm việc nhóm, tiếng Anh", {"communication", "teamwork", "english"}),
    ],
)
def test_extract_skills_handles_aliases_and_hyphens(text, expected):
    assert set(extract_skills(text, CATALOG)) == expected


def test_extract_skills_avoids_substring_false_positives():
    found = set(extract_skills("PostgreSQL, Node.js, JavaScript developer, excellent", CATALOG))
    assert "sql" not in found          # không khớp trong "postgresql"
    assert "java" not in found         # không khớp trong "javascript"
    assert "excel" not in found        # không khớp trong "excellent"
    assert {"postgresql", "node.js", "javascript"} <= found


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Kế toán tổng hợp, thành thạo MISA, kê khai thuế GTGT, lập báo cáo tài chính, Excel",
         {"ke-toan", "misa", "ke-khai-thue", "bao-cao-tai-chinh", "excel"}),
        ("Chạy Facebook Ads, Google Ads, tối ưu SEO và content marketing",
         {"facebook-ads", "google-ads", "seo", "content-marketing"}),
        ("Khai báo hải quan, chuẩn bị chứng từ xuất nhập khẩu, hiểu Incoterms",
         {"khai-bao-hai-quan", "xuat-nhap-khau", "incoterms"}),
        ("Kỹ sư QA/QC, duy trì ISO 9001, đọc bản vẽ AutoCAD, triển khai 5S",
         {"qa-qc", "iso-9001", "autocad", "lean"}),
        ("Lễ tân khách sạn, tiếng Anh giao tiếp, chăm sóc khách hàng",
         {"le-tan", "english", "communication", "cham-soc-khach-hang"}),
        ("Điều dưỡng, chăm sóc người bệnh theo y lệnh", {"dieu-duong", "cham-soc-benh-nhan"}),
    ],
)
def test_extract_skills_other_industries(text, expected):
    assert set(extract_skills(text, CATALOG)) == expected


def test_extract_skills_avoids_vietnamese_false_positives():
    # "thuê" (thuê nhà) ≠ "thuế"; "được" ≠ "dược"; "phục vụ người dùng" không phải kỹ năng nhà hàng
    found = set(extract_skills("Cho thuê nhà, làm được việc, phục vụ 200.000 người dùng", CATALOG))
    assert found == set()


def test_seed_jobs_cover_many_industries():
    from seed_data import INDUSTRIES, SAMPLE_JDS

    industries = {jd["industry"] for jd in SAMPLE_JDS}
    assert len(industries) >= 10 and industries <= set(INDUSTRIES)
    for jd in SAMPLE_JDS:  # kỹ năng khai báo trong JD mẫu phải nhận diện được từ chính mô tả
        detected = set(extract_skills(jd["description"], CATALOG))
        assert set(jd["required_skills"]) <= detected, jd["title"]


def test_normalize_skill():
    assert normalize_skill("  ReactJS ") == "react"
    assert normalize_skill("Học máy") == "machine-learning"


# ---------------------------------------------------------------- chấm điểm

def test_phone_regex_ignores_year_ranges():
    assert find_phone_numbers("2019 - 2021: Backend Developer") == []
    assert find_phone_numbers("01/2020 - 05/2023") == []
    assert find_phone_numbers("Lương 10.000.000.000 đồng") == []
    assert find_phone_numbers("SĐT: 0912 345 678") == ["0912 345 678"]
    assert find_phone_numbers("Phone +84 903 111 222") == ["+84 903 111 222"]
    assert find_phone_numbers("Tel (028) 3822 1234") == ["(028) 3822 1234"]


def test_metric_evidence_keeps_results_on_lines_with_dates():
    text = "2019 - 2021: Tăng 30% doanh thu, phục vụ 200.000 người dùng tại công ty ABC"
    evidence = find_metric_evidence(text)
    assert "30%" in evidence
    assert "200.000" in evidence
    assert all(not e.startswith(("2019", "2021")) for e in evidence)


def test_metric_evidence_ignores_company_word_ty():
    # bản cũ so chuỗi con: "ty" trong "công ty" biến mọi con số gần đó thành "số liệu"
    assert find_metric_evidence("Làm việc tại công ty 3C") == []


def test_analyze_cv_on_sample_cv():
    text = SAMPLE_CVS[0]["raw_text"]
    skills = extract_skills(text, CATALOG)
    result = analyze_cv(text, skills, CATEGORIES, len(CATALOG))
    assert result["metrics"]["email_found"] and result["metrics"]["phone_found"]
    assert result["sections"]["experience"] and result["sections"]["education"]
    assert 0 <= result["total_score"] <= 100
    assert set(result["criteria"]) == {"completeness", "clarity", "keyword_density", "ats_format", "consistency"}
    assert all(0 <= v <= 20 for v in result["criteria"].values())


def test_score_cv_is_deterministic_without_llm(monkeypatch):
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    text = SAMPLE_CVS[1]["raw_text"]
    skills = extract_skills(text, CATALOG)
    first = score_cv(text, skills, CATEGORIES)
    second = score_cv(text, skills, CATEGORIES)
    assert first == second
    assert first.model_version == "rules-v2"
    assert first.total_score == sum(first.criteria.values())


def test_parse_llm_scores_validates_and_clamps():
    criteria, suggestions = parse_llm_scores({
        "completeness": "15/20", "clarity": 25, "keyword_density": -3,
        "ats_format": 12.6, "consistency": "10", "suggestions": ["  A ", "", "B"],
    })
    assert criteria == {"completeness": 15, "clarity": 20, "keyword_density": 0,
                        "ats_format": 13, "consistency": 10}
    assert suggestions == ["A", "B"]
    with pytest.raises(KeyError):
        parse_llm_scores({"completeness": 10})
    with pytest.raises(ValueError):
        parse_llm_scores({**dict.fromkeys(["completeness", "clarity", "keyword_density", "ats_format"], 1),
                          "consistency": "không biết"})


# ---------------------------------------------------------------- embedding chia đoạn

def test_chunk_text_respects_token_budget():
    words = [f"w{i}" for i in range(50)]
    chunks = chunk_text(" ".join(words), lambda ws: [3] * len(ws), max_tokens=30)
    assert len(chunks) == 5                       # 10 từ x 3 token = 30 token mỗi đoạn
    assert " ".join(chunks).split() == words     # không mất / lặp từ nào


def test_pool_chunk_vectors_is_normalized_weighted_mean():
    pooled = _pool_chunk_vectors(np.array([[1.0, 0.0], [0.0, 1.0]]), [3, 1])
    assert np.isclose(np.linalg.norm(pooled), 1.0)
    assert pooled[0] > pooled[1]                 # đoạn dài hơn có trọng số lớn hơn


# ---------------------------------------------------------------- công thức matching

def test_compute_skill_match_and_combine():
    score, matched, missing = compute_skill_match(
        {"python", "docker"}, required={"python", "postgresql"}, optional={"docker", "fastapi"}
    )
    assert score == 0.5
    assert matched == ["docker", "python"]
    assert missing == ["postgresql"]
    assert combine_scores(1.0, 0.5) == pytest.approx(0.7 + 0.15)


def test_compute_skill_match_without_jd_skills():
    assert compute_skill_match({"python"}, set(), set()) == (0.0, [], [])


# ---------------------------------------------------------------- file CV

def test_validate_file_rejects_renamed_files():
    with pytest.raises(ValueError):
        validate_file(b"", "cv.pdf")
    with pytest.raises(ValueError):
        validate_file(b"\x89PNG....", "cv.pdf")
    with pytest.raises(ValueError):
        validate_file(b"%PDF-1.7", "cv.doc")
    validate_file(b"%PDF-1.7 ...", "CV.PDF")


def test_corrupt_files_raise_friendly_value_error():
    with pytest.raises(ValueError, match="PDF"):
        extract_text(b"%PDF-1.7 not really a pdf", "cv.pdf")
    with pytest.raises(ValueError, match="DOCX"):
        extract_text(b"PK\x03\x04 broken zip", "cv.docx")


def test_docx_tables_are_extracted():
    import docx

    document = docx.Document()
    document.add_paragraph("Nguyễn Văn A - Backend Developer, 3 năm kinh nghiệm phát triển hệ thống")
    table = document.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Kỹ năng"
    table.cell(0, 1).text = "Python, Docker, PostgreSQL"
    buffer = io.BytesIO()
    document.save(buffer)

    text = extract_text(buffer.getvalue(), "cv.docx")
    assert "Python, Docker, PostgreSQL" in text
    assert set(extract_skills(text, CATALOG)) >= {"python", "docker", "postgresql"}


# ---------------------------------------------------------------- dữ liệu Kaggle

@pytest.mark.parametrize(
    "text, expected",
    [
        ("Provided patient care, CPR certified, EHR documentation", {"cham-soc-benh-nhan", "so-cap-cuu", "ho-so-benh-an-dien-tu"}),
        ("Culinary arts, menu planning, ServSafe and HACCP compliance", {"nau-an", "an-toan-thuc-pham"}),
        ("Managed payroll, recruiting and onboarding", {"cb-luong-thuong", "tuyen-dung-nhan-su"}),
        ("Director of Business Development, Salesforce", {"phat-trien-kinh-doanh", "crm"}),
        ("Accounts payable, general ledger, budgeting", {"ke-toan", "phan-tich-tai-chinh"}),
        ("C#, C++ and PHP; help desk; Cisco routers", {"csharp", "cpp", "php", "ho-tro-ky-thuat", "quan-tri-mang"}),
    ],
)
def test_extract_skills_english_resume_terms(text, expected):
    assert expected <= set(extract_skills(text, CATALOG))


def test_content_alone_is_not_content_marketing():
    # Lỗi phát hiện nhờ CV thật: "fabric content", "HR content" từng bị nhận là Content Marketing
    assert "content-marketing" not in extract_skills("Reviewed fabric content and HR content requirements", CATALOG)
    assert "content-marketing" in extract_skills("Content creation for social media", CATALOG)


def test_english_skill_headings_are_sections():
    cv = "Summary\nAccountant with 5 years.\nHighlights\nExcel, QuickBooks\nExperience\nABC Corp 2019 - 2023"
    sections = analyze_cv(cv, ["excel"])["sections"]
    assert sections["skills"] == ["Highlights"]


def test_kaggle_loader_restores_lines_and_maps_industry(tmp_path):
    from kaggle_dataset import load_resumes

    path = tmp_path / "Resume.csv"
    path.write_text(
        '﻿Resume,Category\n'
        '"   HEAD CHEF     Summary   Cooking for 10 years.     Skills   Food safety","CHEF"\n'
        '"   PILOT   Summary   Flying","AVIATION"\n'
        '"",HR\n',
        encoding="utf-8",
    )
    resumes = load_resumes(path)
    assert [(r.index, r.category, r.industry) for r in resumes] == [(1, "CHEF", "hospitality"), (2, "AVIATION", "other")]
    assert resumes[0].text.splitlines() == ["HEAD CHEF", "Summary", "Cooking for 10 years.", "Skills", "Food safety"]


def test_expected_hit_at_k_handles_ties():
    from evaluate_kaggle import expected_hit_at_k

    assert expected_hit_at_k([0.9, 0.5, 0.1], [False, True, False], 1) == 0.0
    assert expected_hit_at_k([0.9, 0.5, 0.1], [False, True, False], 3) == 1.0
    # 4 tin bằng điểm, 1 tin đúng -> xếp ngẫu nhiên thì top-1 đúng với xác suất 1/4
    assert expected_hit_at_k([0.0] * 4, [True, False, False, False], 1) == pytest.approx(0.25)
    assert expected_hit_at_k([0.0] * 4, [True, False, False, False], 2) == pytest.approx(0.5)
