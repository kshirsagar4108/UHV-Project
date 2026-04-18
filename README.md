# 🌊 HopeFlow — Charity & Crowdfunding Platform
### UHV Project | Full-Stack Web Application

---

## 📁 Project Structure

```
hopeflow/
├── frontend/
│   ├── index.html          ← Main HTML page
│   ├── css/
│   │   └── style.css       ← All styles (dark theme, responsive)
│   └── js/
│       └── script.js       ← Frontend logic, API calls, UI interactions
│
├── backend/
│   ├── main.py             ← FastAPI application (all REST API routes)
│   └── requirements.txt    ← Python dependencies
│
├── database/
│   ├── schema.sql          ← SQLite schema + seed data
│   ├── init_db.py          ← DB initialization script
│   └── hopeflow.db         ← Auto-created SQLite database file
│
└── README.md
```

---

## ⚡ Quick Start

### Step 1 — Initialize the Database
```bash
cd hopeflow
python database/init_db.py
```

### Step 2 — Install Backend Dependencies
```bash
pip install -r backend/requirements.txt
```

### Step 3 — Start the FastAPI Backend
```bash
uvicorn backend.main:app --reload --port 8000
```

### Step 4 — Open the Frontend
Open `frontend/index.html` in your browser,  
**OR** visit `http://localhost:8000` to serve it via FastAPI.

### Step 5 — View API Docs
Visit: `http://localhost:8000/docs`  
(Interactive Swagger UI — test all endpoints)

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/campaigns` | List all campaigns |
| GET | `/api/campaigns?category=education` | Filter by category |
| GET | `/api/campaigns/{id}` | Get single campaign |
| POST | `/api/campaigns` | Create new campaign |
| PATCH | `/api/campaigns/{id}` | Update campaign |
| DELETE | `/api/campaigns/{id}` | Delete campaign |
| POST | `/api/donations` | Make a donation |
| GET | `/api/donations/campaign/{id}` | Campaign donations |
| POST | `/api/campaign-updates` | Post impact update |
| GET | `/api/users/{id}` | Get user profile |
| GET | `/api/users?role=organizer` | List users by role |
| GET | `/api/stats` | Platform statistics |

---

## 🗄️ Database Tables

| Table | Description |
|-------|-------------|
| `users` | Donors and campaign organizers |
| `campaigns` | All fundraising campaigns |
| `donations` | Every donation transaction |
| `campaign_updates` | Impact stories and progress updates |
| `categories` | Campaign category lookup |

---

## ✨ Features

- **Campaign Creation** — Full form with live preview
- **Donation System** — Razorpay-ready API with UPI/Card/Net Banking
- **Progress Tracking** — Animated progress bars, % funded, days left
- **Impact Stories** — Organizers post updates with photos
- **User Profiles** — Donors and organizers with stats
- **Category Filtering** — Education, Health, Disaster, Community, Environment
- **Responsive Design** — Works on mobile, tablet, and desktop
- **API-First** — Frontend gracefully falls back to demo data if backend is offline

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Python 3.11+, FastAPI |
| Database | SQLite (via Python `sqlite3`) |
| API Docs | Swagger UI (auto-generated) |
| Fonts | Playfair Display + DM Sans |
| Payment | Razorpay (integration-ready) |

---

## 👥 Team / Subject

- **Subject**: Universal Human Values (UHV)
- **Theme**: Technology for Social Good
- **Platform Type**: Charity Crowdfunding (similar to ImpactGuru, Ketto)

---

*HopeFlow — Every rupee matters. 💚*
