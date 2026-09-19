from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.core.config import settings


# Neon PostgreSQL requires sslmode=require if not already in the URL
def _get_engine_url() -> str:
    url = settings.DATABASE_URL
    if not url:
        raise ValueError("DATABASE_URL is not set in environment variables.")
    if "neon" in url and "sslmode" not in url:
        separator = "&" if "?" in url else "?"
        url = f"{url}{separator}sslmode=require"

    return url


db_url = _get_engine_url()
if "sqlite" in db_url:
    engine = create_engine(db_url, connect_args={"check_same_thread": False})
else:
    engine = create_engine(
        db_url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


if "sqlite" in db_url:
    # Ensure models are imported so metadata is populated
    import app.models.models  # noqa
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

