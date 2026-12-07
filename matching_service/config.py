"""
config.py
---------
Nạp biến môi trường từ file .env (nếu có) — import module này TRƯỚC các module khác
trong mọi entry point (main.py, seed_data.py, smoke_test_matching.py, demo_app.py)
để không phải export biến môi trường bằng tay trên Windows/macOS/Linux.
"""

from pathlib import Path

try:
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).with_name(".env"))
except ImportError:  # python-dotenv chưa cài: dùng biến môi trường của hệ thống
    pass
