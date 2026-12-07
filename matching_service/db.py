"""
db.py
-----
Tạo connection pool asyncpg có đăng ký kiểu `vector` của pgvector.

Bản cũ thiếu bước register_vector -> asyncpg không biết kiểu `vector`, mọi lệnh
INSERT embedding (seed_data.py, /cv/upload) đều lỗi
"invalid input for query argument: [...] (expected str, got list)".
"""

from __future__ import annotations

import os

import asyncpg
from pgvector.asyncpg import register_vector

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/recruitment")


async def _init_connection(conn: asyncpg.Connection) -> None:
    await register_vector(conn)


async def create_pool(**kwargs) -> asyncpg.Pool:
    return await asyncpg.create_pool(DATABASE_URL, init=_init_connection, **kwargs)
