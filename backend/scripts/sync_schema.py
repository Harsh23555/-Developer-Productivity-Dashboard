import os
import sys
from sqlalchemy import inspect, text

from app.core.database import engine, Base
from app.models.models import *

def sync_schema():
    print("[+] Ensuring database tables exist and schema is synced...")
    Base.metadata.create_all(bind=engine)

    inspector = inspect(engine)
    existing_tables = inspector.get_table_names()

    with engine.connect() as conn:
        if 'users' in existing_tables:
            user_cols = [c['name'] for c in inspector.get_columns('users')]
            if 'password_hash' not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255)"))
            if 'role' not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'student'"))
            if 'organization' not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS organization VARCHAR(255)"))
            if 'updated_at' not in user_cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP"))

        if 'opportunities' in existing_tables:
            opp_cols = [c['name'] for c in inspector.get_columns('opportunities')]
            if 'created_by' not in opp_cols:
                conn.execute(text("ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES users(id) ON DELETE SET NULL"))

        if 'activity_logs' in existing_tables:
            act_cols = [c['name'] for c in inspector.get_columns('activity_logs')]
            if 'action' not in act_cols:
                conn.execute(text("ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS action VARCHAR(255)"))

        conn.commit()
    print("[SUCCESS] Schema synced with Cloud PostgreSQL DB!")

if __name__ == "__main__":
    sync_schema()
