"""
HopeFlow — Database Initialization
Run this once to create and seed hopeflow.db
Usage: python database/init_db.py
"""

import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "hopeflow.db")
SQL_PATH = os.path.join(os.path.dirname(__file__), "schema.sql")


def init_database():
    print("🗄️  Initializing HopeFlow database...")
    with open(SQL_PATH, "r") as f:
        sql_script = f.read()

    conn = sqlite3.connect(DB_PATH)
    conn.executescript(sql_script)
    conn.commit()

    # Verify tables
    cursor = conn.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = [row[0] for row in cursor.fetchall()]
    print(f"✅ Tables created: {', '.join(tables)}")

    cursor = conn.execute("SELECT COUNT(*) FROM campaigns")
    count = cursor.fetchone()[0]
    print(f"✅ Seed data: {count} campaigns loaded")

    conn.close()
    print(f"✅ Database ready at: {DB_PATH}")


if __name__ == "__main__":
    init_database()
