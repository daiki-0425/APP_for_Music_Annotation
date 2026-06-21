from contextlib import asynccontextmanager
from pathlib import Path
import sqlite3

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent.parent
DB_PATH = BASE_DIR / "music_va_app.db"
WAV_DIR = BASE_DIR / "frontend" / "public" / "wav"


class AnnotationCreate(BaseModel):
    user_id: str
    music_file: str
    valence: float
    arousal: float


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_connection()
    cur = conn.cursor()

    cur.execute("""
        CREATE TABLE IF NOT EXISTS annotations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            music_file TEXT NOT NULL,
            valence REAL NOT NULL,
            arousal REAL NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, music_file)
        )
    """)

    conn.commit()
    conn.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "Music VA backend is running"}


@app.get("/music-files")
def get_music_files():
    if not WAV_DIR.exists():
        return []

    files = [
        path.name
        for path in sorted(WAV_DIR.iterdir())
        if path.is_file() and path.suffix.lower() == ".wav"
    ]
    return files


@app.post("/annotations")
def create_or_update_annotation(annotation: AnnotationCreate):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        INSERT INTO annotations (
            user_id,
            music_file,
            valence,
            arousal
        )
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id, music_file)
        DO UPDATE SET
            valence = excluded.valence,
            arousal = excluded.arousal,
            updated_at = CURRENT_TIMESTAMP
        """,
        (
            annotation.user_id,
            annotation.music_file,
            annotation.valence,
            annotation.arousal,
        ),
    )

    conn.commit()

    cur.execute(
        """
        SELECT
            id,
            user_id,
            music_file,
            valence,
            arousal,
            created_at,
            updated_at
        FROM annotations
        WHERE user_id = ? AND music_file = ?
        """,
        (annotation.user_id, annotation.music_file),
    )
    row = cur.fetchone()
    conn.close()

    return {
        "message": "saved",
        "data": dict(row),
    }


@app.get("/annotations/{user_id}")
def get_annotations_by_user(user_id: str):
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        SELECT
            id,
            user_id,
            music_file,
            valence,
            arousal,
            created_at,
            updated_at
        FROM annotations
        WHERE user_id = ?
        ORDER BY id
        """,
        (user_id,),
    )

    rows = cur.fetchall()
    conn.close()

    return [dict(row) for row in rows]
