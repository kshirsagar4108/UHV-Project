"""
HopeFlow — FastAPI Backend
Run: uvicorn backend.main:app --reload --port 8000
Docs: http://localhost:8000/docs
"""

from fastapi import FastAPI, HTTPException, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, EmailStr
from typing import Optional, List
import sqlite3
import os
import hashlib
import uuid
from datetime import datetime

# ── App Setup ────────────────────────────────────────────────
app = FastAPI(
    title="HopeFlow API",
    description="Charity & Crowdfunding Platform REST API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],       # In production: restrict to your domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve frontend static files
FRONTEND_DIR = os.path.normpath(os.path.join(os.path.dirname(__file__), "..", "frontend"))
app.mount("/css", StaticFiles(directory=os.path.join(FRONTEND_DIR, "css")), name="css")
app.mount("/js", StaticFiles(directory=os.path.join(FRONTEND_DIR, "js")), name="js")

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "database", "hopeflow.db")


# ── Database Helper ───────────────────────────────────────────
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row   # dict-like rows
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
    finally:
        conn.close()


# ── Pydantic Schemas ──────────────────────────────────────────

class UserRegister(BaseModel):
    name: str
    email: str
    password: str
    role: str = "donor"
    city: Optional[str] = None
    bio: Optional[str] = None

class UserLogin(BaseModel):
    email: str
    password: str

class CampaignCreate(BaseModel):
    organizer_id: int
    title: str
    description: str
    category: str
    goal_amount: float
    deadline: str
    image_url: Optional[str] = None
    is_urgent: int = 0

class CampaignUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    is_urgent: Optional[int] = None

class DonationCreate(BaseModel):
    campaign_id: int
    donor_id: Optional[int] = None
    donor_name: str = "Anonymous"
    donor_email: Optional[str] = None
    amount: float
    message: Optional[str] = None
    payment_method: str = "card"
    is_anonymous: int = 0

class CampaignUpdatePost(BaseModel):
    campaign_id: int
    title: str
    content: str
    image_url: Optional[str] = None


# ── Utility ───────────────────────────────────────────────────
def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

def row_to_dict(row) -> dict:
    return dict(row) if row else None

def rows_to_list(rows) -> list:
    return [dict(r) for r in rows]


# ── Root: serve frontend ──────────────────────────────────────
@app.get("/", include_in_schema=False)
def serve_frontend():
    index = os.path.join(FRONTEND_DIR, "index.html")
    return FileResponse(index)


# ══════════════════════════════════════════════════════════════
#  AUTH ROUTES
# ══════════════════════════════════════════════════════════════

@app.post("/api/auth/register", tags=["Auth"])
def register(data: UserRegister, db: sqlite3.Connection = Depends(get_db)):
    """Register a new user (donor or organizer)."""
    existing = db.execute("SELECT id FROM users WHERE email = ?", (data.email,)).fetchone()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed = hash_password(data.password)
    db.execute(
        "INSERT INTO users (name, email, password, role, city, bio) VALUES (?,?,?,?,?,?)",
        (data.name, data.email, hashed, data.role, data.city, data.bio)
    )
    db.commit()
    user = db.execute("SELECT id, name, email, role FROM users WHERE email=?", (data.email,)).fetchone()
    return {"success": True, "user": row_to_dict(user)}


@app.post("/api/auth/login", tags=["Auth"])
def login(data: UserLogin, db: sqlite3.Connection = Depends(get_db)):
    """Authenticate user and return profile."""
    hashed = hash_password(data.password)
    user = db.execute(
        "SELECT id, name, email, role, city, bio, avatar FROM users WHERE email=? AND password=?",
        (data.email, hashed)
    ).fetchone()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return {"success": True, "user": row_to_dict(user)}


# ══════════════════════════════════════════════════════════════
#  CAMPAIGN ROUTES
# ══════════════════════════════════════════════════════════════

@app.get("/api/campaigns", tags=["Campaigns"])
def list_campaigns(
    category: Optional[str] = Query(None),
    status: str = Query("active"),
    limit: int = Query(20, le=100),
    offset: int = Query(0),
    db: sqlite3.Connection = Depends(get_db)
):
    """List all campaigns with optional category filter."""
    sql = """
        SELECT c.*, u.name AS organizer_name, u.city AS organizer_city,
               CAST(julianday(c.deadline) - julianday('now') AS INTEGER) AS days_left,
               ROUND(c.raised_amount / c.goal_amount * 100, 1) AS percent_funded,
               (SELECT COUNT(*) FROM donations d WHERE d.campaign_id = c.id AND d.status='success') AS donor_count
        FROM campaigns c
        JOIN users u ON c.organizer_id = u.id
        WHERE c.status = ?
    """
    params = [status]
    if category:
        sql += " AND c.category = ?"
        params.append(category)
    sql += " ORDER BY c.is_urgent DESC, c.created_at DESC LIMIT ? OFFSET ?"
    params += [limit, offset]

    rows = db.execute(sql, params).fetchall()
    total = db.execute("SELECT COUNT(*) FROM campaigns WHERE status=?", [status]).fetchone()[0]
    return {"campaigns": rows_to_list(rows), "total": total}


@app.get("/api/campaigns/{campaign_id}", tags=["Campaigns"])
def get_campaign(campaign_id: int, db: sqlite3.Connection = Depends(get_db)):
    """Get a single campaign by ID with updates and recent donors."""
    campaign = db.execute("""
        SELECT c.*, u.name AS organizer_name, u.city AS organizer_city, u.bio AS organizer_bio,
               CAST(julianday(c.deadline) - julianday('now') AS INTEGER) AS days_left,
               ROUND(c.raised_amount / c.goal_amount * 100, 1) AS percent_funded,
               (SELECT COUNT(*) FROM donations d WHERE d.campaign_id = c.id AND d.status='success') AS donor_count
        FROM campaigns c JOIN users u ON c.organizer_id = u.id
        WHERE c.id = ?
    """, (campaign_id,)).fetchone()

    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")

    updates = db.execute(
        "SELECT * FROM campaign_updates WHERE campaign_id=? ORDER BY created_at DESC",
        (campaign_id,)
    ).fetchall()

    recent_donors = db.execute("""
        SELECT donor_name, amount, message, created_at
        FROM donations WHERE campaign_id=? AND status='success'
        ORDER BY created_at DESC LIMIT 10
    """, (campaign_id,)).fetchall()

    return {
        "campaign": row_to_dict(campaign),
        "updates": rows_to_list(updates),
        "recent_donors": rows_to_list(recent_donors)
    }


@app.post("/api/campaigns", tags=["Campaigns"])
def create_campaign(data: CampaignCreate, db: sqlite3.Connection = Depends(get_db)):
    """Create a new fundraising campaign."""
    valid_categories = ["education", "health", "disaster", "community", "environment"]
    if data.category not in valid_categories:
        raise HTTPException(status_code=400, detail=f"Category must be one of: {valid_categories}")

    cursor = db.execute("""
        INSERT INTO campaigns (organizer_id, title, description, category, goal_amount, deadline, image_url, is_urgent)
        VALUES (?,?,?,?,?,?,?,?)
    """, (data.organizer_id, data.title, data.description, data.category,
          data.goal_amount, data.deadline, data.image_url, data.is_urgent))
    db.commit()

    new_id = cursor.lastrowid
    campaign = db.execute("SELECT * FROM campaigns WHERE id=?", (new_id,)).fetchone()
    return {"success": True, "campaign": row_to_dict(campaign)}


@app.patch("/api/campaigns/{campaign_id}", tags=["Campaigns"])
def update_campaign(campaign_id: int, data: CampaignUpdate, db: sqlite3.Connection = Depends(get_db)):
    """Update campaign details."""
    fields, values = [], []
    for field, val in data.dict(exclude_none=True).items():
        fields.append(f"{field} = ?")
        values.append(val)
    if not fields:
        raise HTTPException(status_code=400, detail="No fields to update")

    values += [datetime.now().isoformat(), campaign_id]
    db.execute(f"UPDATE campaigns SET {', '.join(fields)}, updated_at=? WHERE id=?", values)
    db.commit()
    return {"success": True}


@app.delete("/api/campaigns/{campaign_id}", tags=["Campaigns"])
def delete_campaign(campaign_id: int, db: sqlite3.Connection = Depends(get_db)):
    """Delete a campaign (organizer/admin only in production)."""
    db.execute("DELETE FROM campaigns WHERE id=?", (campaign_id,))
    db.commit()
    return {"success": True, "message": "Campaign deleted"}


# ══════════════════════════════════════════════════════════════
#  DONATION ROUTES
# ══════════════════════════════════════════════════════════════

@app.post("/api/donations", tags=["Donations"])
def make_donation(data: DonationCreate, db: sqlite3.Connection = Depends(get_db)):
    """Process a donation and update campaign raised_amount."""
    campaign = db.execute(
        "SELECT id, status, goal_amount, raised_amount FROM campaigns WHERE id=?",
        (data.campaign_id,)
    ).fetchone()

    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    if campaign["status"] != "active":
        raise HTTPException(status_code=400, detail="Campaign is not accepting donations")
    if data.amount <= 0:
        raise HTTPException(status_code=400, detail="Donation amount must be positive")

    txn_id = f"TXN_{uuid.uuid4().hex[:10].upper()}"
    donor_name = "Anonymous" if data.is_anonymous else data.donor_name

    db.execute("""
        INSERT INTO donations (campaign_id, donor_id, donor_name, donor_email, amount,
                               message, payment_method, transaction_id, is_anonymous)
        VALUES (?,?,?,?,?,?,?,?,?)
    """, (data.campaign_id, data.donor_id, donor_name, data.donor_email, data.amount,
          data.message, data.payment_method, txn_id, data.is_anonymous))

    # Update raised amount
    new_raised = campaign["raised_amount"] + data.amount
    new_status = "completed" if new_raised >= campaign["goal_amount"] else "active"
    db.execute(
        "UPDATE campaigns SET raised_amount=?, status=?, updated_at=? WHERE id=?",
        (new_raised, new_status, datetime.now().isoformat(), data.campaign_id)
    )
    db.commit()

    return {
        "success": True,
        "transaction_id": txn_id,
        "amount": data.amount,
        "new_raised": new_raised,
        "goal_reached": new_status == "completed"
    }


@app.get("/api/donations/campaign/{campaign_id}", tags=["Donations"])
def campaign_donations(campaign_id: int, limit: int = 20, db: sqlite3.Connection = Depends(get_db)):
    """Get all donations for a campaign."""
    rows = db.execute("""
        SELECT donor_name, amount, message, payment_method, created_at
        FROM donations WHERE campaign_id=? AND status='success'
        ORDER BY created_at DESC LIMIT ?
    """, (campaign_id, limit)).fetchall()
    return {"donations": rows_to_list(rows)}


# ══════════════════════════════════════════════════════════════
#  CAMPAIGN UPDATES (Impact Stories)
# ══════════════════════════════════════════════════════════════

@app.post("/api/campaign-updates", tags=["Updates"])
def post_update(data: CampaignUpdatePost, db: sqlite3.Connection = Depends(get_db)):
    """Post a campaign update / impact story."""
    db.execute(
        "INSERT INTO campaign_updates (campaign_id, title, content, image_url) VALUES (?,?,?,?)",
        (data.campaign_id, data.title, data.content, data.image_url)
    )
    db.commit()
    return {"success": True, "message": "Update posted successfully"}


# ══════════════════════════════════════════════════════════════
#  USER / PROFILE ROUTES
# ══════════════════════════════════════════════════════════════

@app.get("/api/users/{user_id}", tags=["Users"])
def get_user(user_id: int, db: sqlite3.Connection = Depends(get_db)):
    """Get public profile of a user."""
    user = db.execute(
        "SELECT id, name, email, role, city, bio, avatar, created_at FROM users WHERE id=?",
        (user_id,)
    ).fetchone()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    campaigns = db.execute(
        "SELECT id, title, raised_amount, goal_amount, status FROM campaigns WHERE organizer_id=?",
        (user_id,)
    ).fetchall()

    total_donated = db.execute(
        "SELECT COALESCE(SUM(amount),0) FROM donations WHERE donor_id=? AND status='success'",
        (user_id,)
    ).fetchone()[0]

    return {
        "user": row_to_dict(user),
        "campaigns": rows_to_list(campaigns),
        "total_donated": total_donated
    }


@app.get("/api/users", tags=["Users"])
def list_users(role: Optional[str] = None, db: sqlite3.Connection = Depends(get_db)):
    """List all users, optionally filtered by role."""
    sql = "SELECT id, name, role, city, bio, avatar FROM users"
    params = []
    if role:
        sql += " WHERE role = ?"
        params.append(role)
    rows = db.execute(sql, params).fetchall()
    return {"users": rows_to_list(rows)}


# ══════════════════════════════════════════════════════════════
#  STATS / DASHBOARD
# ══════════════════════════════════════════════════════════════

@app.get("/api/stats", tags=["Stats"])
def platform_stats(db: sqlite3.Connection = Depends(get_db)):
    """Get overall platform statistics."""
    total_raised   = db.execute("SELECT COALESCE(SUM(raised_amount),0) FROM campaigns").fetchone()[0]
    total_campaigns= db.execute("SELECT COUNT(*) FROM campaigns").fetchone()[0]
    completed      = db.execute("SELECT COUNT(*) FROM campaigns WHERE status='completed'").fetchone()[0]
    total_donors   = db.execute("SELECT COUNT(DISTINCT donor_id) FROM donations WHERE status='success'").fetchone()[0]
    total_donations= db.execute("SELECT COUNT(*) FROM donations WHERE status='success'").fetchone()[0]
    categories     = db.execute("""
        SELECT category, COUNT(*) AS count, SUM(raised_amount) AS raised
        FROM campaigns GROUP BY category
    """).fetchall()

    return {
        "total_raised": total_raised,
        "total_campaigns": total_campaigns,
        "completed_campaigns": completed,
        "total_donors": total_donors,
        "total_donations": total_donations,
        "by_category": rows_to_list(categories)
    }
