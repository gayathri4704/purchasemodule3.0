from contextlib import asynccontextmanager
from datetime import datetime, timezone
import json
import logging
import os
from pathlib import Path
from typing import Any, Dict
import uuid

import asyncpg
from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, HTTPException
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logger = logging.getLogger(__name__)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)

DATABASE_URL = (
    os.environ.get("DATABASE_URL")
    or os.environ.get("POSTGRES_URL")
    or "postgresql://postgres:postgres@localhost:5432/erp_purchase"
)
APP_STATE_ID = "default"


class ERPState(BaseModel):
    data: Dict[str, Any] = Field(default_factory=dict)


class StatusCheckCreate(BaseModel):
    client_name: str


async def init_db(pool: asyncpg.Pool) -> None:
    async with pool.acquire() as conn:
        await conn.execute(
            """
            CREATE TABLE IF NOT EXISTS app_state (
                id TEXT PRIMARY KEY,
                data JSONB NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )
        await conn.execute(
            """
            CREATE TABLE IF NOT EXISTS status_checks (
                id TEXT PRIMARY KEY,
                client_name TEXT NOT NULL,
                timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=5)
    await init_db(app.state.pool)
    logger.info("Connected to PostgreSQL")
    try:
        yield
    finally:
        await app.state.pool.close()
        logger.info("PostgreSQL connection pool closed")


app = FastAPI(title="ERP Purchase Module API", lifespan=lifespan)
api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"message": "ERP Purchase Module API", "database": "postgresql"}


@api_router.get("/erp", response_model=ERPState)
async def get_erp_state():
    async with app.state.pool.acquire() as conn:
        row = await conn.fetchrow("SELECT data FROM app_state WHERE id = $1", APP_STATE_ID)
    if not row:
        return {"data": {}}
    data = row["data"]
    return {"data": json.loads(data) if isinstance(data, str) else data}


@api_router.put("/erp", response_model=ERPState)
async def save_erp_state(payload: ERPState):
    async with app.state.pool.acquire() as conn:
        await conn.execute(
            """
            INSERT INTO app_state (id, data, updated_at)
            VALUES ($1, $2::jsonb, NOW())
            ON CONFLICT (id)
            DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
            """,
            APP_STATE_ID,
            json.dumps(payload.data),
        )
    return payload


@api_router.post("/status")
async def create_status_check(input: StatusCheckCreate):
    async with app.state.pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            INSERT INTO status_checks (id, client_name)
            VALUES ($1, $2)
            RETURNING id, client_name, timestamp
            """,
            str(uuid.uuid4()),
            input.client_name,
        )
    return dict(row)


@api_router.get("/status")
async def get_status_checks():
    async with app.state.pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT id, client_name, timestamp
            FROM status_checks
            ORDER BY timestamp DESC
            LIMIT 1000
            """
        )
    return [dict(row) for row in rows]


@api_router.get("/health")
async def health():
    try:
        async with app.state.pool.acquire() as conn:
            db_time = await conn.fetchval("SELECT NOW()")
        return {
            "ok": True,
            "database": "postgresql",
            "timestamp": datetime.now(timezone.utc),
            "database_time": db_time,
        }
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
