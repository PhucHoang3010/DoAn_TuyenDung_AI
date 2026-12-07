"""
kaggle_dataset.py
-----------------
Đọc bộ CV thật tải từ Kaggle (file CSV có cột nội dung CV + cột Category) và ánh xạ
nhãn nghề của Kaggle sang 13 ngành của hệ thống (bảng `industries`).

Hỗ trợ các định dạng CSV hay gặp:
  - Resume, Category                  (bản rút gọn, VD Resume_small.csv)
  - ID, Resume_str, Resume_html, Category  (bản đầy đủ "Resume Dataset", ~2.400 CV)
  - Category, Resume                  (bộ "UpdatedResumeDataSet")

LƯU Ý khi viết báo cáo: nhãn Category của bộ này là chuyên mục trang web nơi CV được thu
thập, KHÔNG phải nghề thật của từng người (VD: nhóm AVIATION có CV "Java Intern").
Vì vậy nhãn bị nhiễu; mọi kết quả đánh giá dùng nhãn này phải nêu rõ hạn chế đó.
"""
from __future__ import annotations

import csv
import re
import sys
from dataclasses import dataclass
from pathlib import Path

# Nhãn Kaggle -> mã ngành trong bảng industries. Nhãn không có ngành tương ứng -> "other".
CATEGORY_TO_INDUSTRY = {
    "INFORMATION-TECHNOLOGY": "it",
    "DIGITAL-MEDIA": "marketing",
    "PUBLIC-RELATIONS": "marketing",
    "SALES": "sales",
    "BUSINESS-DEVELOPMENT": "sales",
    "ACCOUNTANT": "finance",
    "FINANCE": "finance",
    "BANKING": "finance",
    "HR": "hr",
    "BPO": "customer-service",
    "DESIGNER": "design",
    "ARTS": "design",
    "ENGINEERING": "manufacturing",
    "AUTOMOBILE": "manufacturing",
    "CONSTRUCTION": "manufacturing",
    "TEACHER": "education",
    "HEALTHCARE": "healthcare",
    "CHEF": "hospitality",
    # Không có ngành tương ứng rõ ràng trong hệ thống
    "ADVOCATE": "other",
    "AGRICULTURE": "other",
    "APPAREL": "other",
    "AVIATION": "other",
    "CONSULTANT": "other",
    "FITNESS": "other",
}

_TEXT_COLUMNS = ("Resume", "Resume_str", "resume", "resume_text")
_CATEGORY_COLUMNS = ("Category", "category")


@dataclass
class KaggleResume:
    index: int          # số thứ tự dòng trong file (bắt đầu từ 1)
    category: str       # nhãn gốc của Kaggle, VD "CHEF"
    industry: str       # mã ngành đã ánh xạ, VD "hospitality"
    text: str           # nội dung CV đã khôi phục xuống dòng


def restore_lines(raw: str) -> str:
    """
    Bộ Kaggle lưu CV thành 1 dòng: chỗ xuống dòng gốc bị thay bằng chuỗi >= 3 dấu cách.
    Khôi phục lại xuống dòng để bộ chấm điểm nhận ra các mục (Summary, Experience, Skills...);
    nếu gộp hết khoảng trắng thì mọi CV đều 0 điểm "độ đầy đủ" và "cấu trúc ATS".
    """
    lines = re.split(r"[ \t]{3,}|\s*\n\s*", raw or "")
    return "\n".join(re.sub(r"\s+", " ", line).strip() for line in lines if line.strip())


def _pick(columns: list[str], candidates: tuple[str, ...], what: str) -> str:
    for name in candidates:
        if name in columns:
            return name
    raise ValueError(f"CSV không có cột {what} (cần một trong: {', '.join(candidates)}); các cột hiện có: {columns}")


def load_resumes(path: str | Path) -> list[KaggleResume]:
    csv.field_size_limit(sys.maxsize)  # bản đầy đủ có cột HTML rất dài
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        columns = reader.fieldnames or []
        text_col = _pick(columns, _TEXT_COLUMNS, "nội dung CV")
        cat_col = _pick(columns, _CATEGORY_COLUMNS, "nhãn nghề")
        resumes = []
        for i, row in enumerate(reader, start=1):
            text = restore_lines(row[text_col])
            category = (row[cat_col] or "").strip().upper()
            if not text or not category:
                continue
            resumes.append(KaggleResume(i, category, CATEGORY_TO_INDUSTRY.get(category, "other"), text))
    return resumes
