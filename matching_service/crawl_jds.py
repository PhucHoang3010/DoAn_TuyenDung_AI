"""
crawl_jds.py
------------
TEMPLATE thu thập JD thật — chạy trên máy có mạng.

QUAN TRỌNG — đọc trước khi chạy:
1. Đây là khung code mẫu, CHƯA chạy được ngay vì các trang tuyển dụng
   (TopCV, VietnamWorks, ITviec...) thường xuyên đổi cấu trúc HTML và có thể
   chặn crawl tự động. Bạn cần tự kiểm tra HTML thực tế bằng DevTools (F12)
   và chỉnh lại các CSS selector đánh dấu TODO bên dưới cho đúng.
2. Script tự kiểm tra robots.txt và bỏ qua URL bị cấm; bạn vẫn phải tự đọc
   Điều khoản sử dụng của trang. Chỉ thu thập dữ liệu công khai, tốc độ hợp lý
   (có sleep giữa các request), phục vụ mục đích học thuật.
3. Ghi lại CHÍNH XÁC: nguồn, số lượng bản ghi, thời điểm crawl — bắt buộc
   phải có trong báo cáo đồ án để đảm bảo tính trung thực dữ liệu.
4. Cân nhắc dùng Selenium/Playwright thay vì requests nếu trang web render
   nội dung bằng JavaScript (nhiều trang tuyển dụng hiện nay là SPA).

Cài đặt: pip install requests beautifulsoup4
"""

from __future__ import annotations

import csv
import time
from datetime import datetime, timezone
from urllib.parse import urljoin, urlparse
from urllib.robotparser import RobotFileParser

import requests
from bs4 import BeautifulSoup

USER_AGENT = "Mozilla/5.0 (educational research crawler)"
HEADERS = {"User-Agent": USER_AGENT}
DELAY_SECONDS = 2  # lịch sự với server, tránh bị chặn IP
FIELDNAMES = ["title", "description", "location", "source_url", "crawled_at"]

_robots_cache: dict[str, RobotFileParser] = {}


def allowed_by_robots(url: str) -> bool:
    parsed = urlparse(url)
    base = f"{parsed.scheme}://{parsed.netloc}"
    if base not in _robots_cache:
        parser = RobotFileParser(urljoin(base, "/robots.txt"))
        try:
            parser.read()
        except OSError:
            # Không đọc được robots.txt -> thận trọng: coi như không được phép
            parser.disallow_all = True
        _robots_cache[base] = parser
    return _robots_cache[base].can_fetch(USER_AGENT, url)


def fetch_html(url: str) -> BeautifulSoup | None:
    if not allowed_by_robots(url):
        print(f"  ! robots.txt không cho phép: {url}")
        return None
    try:
        resp = requests.get(url, headers=HEADERS, timeout=15)
        resp.raise_for_status()
    except requests.RequestException as exc:
        # 1 trang lỗi không được làm dừng cả phiên crawl
        print(f"  ! Bỏ qua {url}: {exc}")
        return None
    return BeautifulSoup(resp.text, "html.parser")


def fetch_job_list_page(url: str) -> list[str]:
    """
    Lấy danh sách URL chi tiết từng JD từ 1 trang danh sách.
    TODO: thay '.job-item a' bằng selector thật sau khi kiểm tra DevTools.
    """
    soup = fetch_html(url)
    if soup is None:
        return []
    links = []
    for a in soup.select(".job-item a"):  # TODO: chỉnh selector
        href = a.get("href")
        if href:
            # urljoin xử lý đúng cả link tuyệt đối, link gốc "/viec-lam/..." và link tương đối.
            # (bản cũ nối chuỗi url + href -> ra .../tim-viec-lam-it-phan-mem/viec-lam/... sai)
            links.append(urljoin(url, href))
    return list(dict.fromkeys(links))  # bỏ trùng, giữ thứ tự


def fetch_job_detail(url: str) -> dict | None:
    """Lấy chi tiết 1 JD. TODO: chỉnh selector theo cấu trúc trang thật."""
    soup = fetch_html(url)
    if soup is None:
        return None
    try:
        title = soup.select_one("h1.job-title").get_text(strip=True)                  # TODO
        description = soup.select_one(".job-description").get_text("\n", strip=True)  # TODO
        location = soup.select_one(".job-location").get_text(strip=True)               # TODO
    except AttributeError:
        return None  # trang không đúng cấu trúc mong đợi, bỏ qua

    return {
        "title": title,
        "description": description,
        "location": location,
        "source_url": url,
        "crawled_at": datetime.now(timezone.utc).isoformat(),
    }


def crawl(list_urls: list[str], output_csv: str = "jds_raw.csv", max_jobs: int | None = None) -> list[dict]:
    all_jobs: list[dict] = []
    seen_urls: set[str] = set()
    for list_url in list_urls:
        for url in fetch_job_list_page(list_url):
            if url in seen_urls:
                continue
            seen_urls.add(url)
            time.sleep(DELAY_SECONDS)
            job = fetch_job_detail(url)
            if job:
                all_jobs.append(job)
                print(f"  + {job['title']}")
            if max_jobs and len(all_jobs) >= max_jobs:
                break
        if max_jobs and len(all_jobs) >= max_jobs:
            break

    with open(output_csv, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDNAMES)
        writer.writeheader()
        writer.writerows(all_jobs)

    print(f"\nTổng cộng: {len(all_jobs)} JD, lưu vào {output_csv}")
    print("Nhớ ghi lại nguồn + thời điểm crawl này vào báo cáo (Chương 2.2).")
    return all_jobs


if __name__ == "__main__":
    # TODO: thay bằng URL trang danh sách JD thật, ví dụ theo ngành/từ khoá
    SAMPLE_LIST_URLS = [
        "https://www.topcv.vn/tim-viec-lam-it-phan-mem",
    ]
    crawl(SAMPLE_LIST_URLS, max_jobs=50)
