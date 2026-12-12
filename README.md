# Hostel Complaint Management System

A web platform for campus hostels with **offline NLP-based department routing** and **Role-Based Access Control (RBAC)**. It pairs a Python Flask service for complaint classification with a Node.js/Express web application.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture and Data Flow](#architecture-and-data-flow)
- [Supported Categories](#supported-categories)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Demo Credentials](#demo-credentials)
- [Admin Operations](#admin-operations)
- [AI Server API](#ai-server-api)
- [Demo Walkthrough](#demo-walkthrough)
- [Testing](#testing)

---

## Overview

### Problem
Students submitting maintenance complaints usually have to pick a department from a long dropdown. They often choose the wrong one (for example, filing an air conditioner or exhaust fan issue under "General Maintenance" instead of "Electrical"), which leads to manual rerouting, delays, and unresolved issues.

### Solution
Students describe the issue in plain English. The Node.js server sends the text to an offline Flask service running a trained TF-IDF vectorizer and classifier. The complaint is categorized and routed to the correct department queue in SQLite, with no manual selection.

### Architectural Separation

| Component | Responsibility |
|---|---|
| `ai_server/` | Flask microservice for NLP inference and health status only. No database, sessions, or frontend. |
| `ui_app/` | Node.js/Express server for authentication, sessions, authorization, SQLite transactions, admin functions, CSV import, and EJS rendering. |

---

## Features

- **Offline NLP classification.** Fully self-hosted, with no external APIs or internet dependency.
- **Automatic department routing.** Complaints are classified by the ML model alone, without regex or keyword matching.
- **Student portal.** Submit complaints without picking a department, track progress, and view status badges and inspection remarks.
- **Department portal.** Department-scoped complaint queue, inline remarks, and a resolution workflow.
- **Admin console.** System KPIs, complaint monitoring, manual student onboarding, bulk CSV import, department provisioning, and complaint reopening.
- **Role-Based Access Control.** Separate permissions for `Student`, `Department`, and `Admin`.
- **Strict status transitions.**
  - Departments can only move complaints `Open → Resolved`.
  - Admins can only move complaints `Resolved → Open`.
- **Bulk CSV import.** Duplicate detection (in-file and in database), format validation, and salted bcrypt password hashing.
- **Clean UI.** Inter typography, department-tinted badges, confirmation dialogs, and subtle micro-interactions.

---

## Tech Stack

### AI Server (`ai_server/`)

| Tool | Purpose |
|---|---|
| Python 3.12+ | Runtime |
| Flask, Flask-CORS | HTTP API layer |
| scikit-learn | TF-IDF features and Logistic Regression classifier |
| pandas | Dataset processing and stratified splits |
| joblib | Model serialization (`.pkl`) |

### Web Application (`ui_app/`)

| Tool | Purpose |
|---|---|
| Node.js, Express.js | Server and routing |
| EJS | Server-rendered views |
| SQLite (`better-sqlite3`) | Relational database with foreign keys and parameterized queries |
| bcryptjs | Password hashing (cost factor 10) |
| express-session | HTTP-only cookie sessions |
| multer, csv-parser | Streaming CSV uploads |
| Vanilla CSS | Custom design system using CSS variables |

---

## Architecture and Data Flow

```text
Student submits complaint description
                  ↓
          ui_app (Node.js)
                  ↓
     POST http://localhost:5000/api/classify
                  ↓
          ai_server (Flask)
                  ↓
          TF-IDF Vectorizer
                  ↓
     Trained Logistic Regression Model
                  ↓
       Predicted Department (JSON)
                  ↓
          ui_app (Node.js)
                  ↓
        Saved to SQLite
                  ↓
  Routed to Department Queue
```

---

## Supported Categories

The model supports 22 complaint categories, discovered dynamically from the trained model. Department creation in the Admin Console is synchronized with this list.

| # | Category | Typical Issues |
|---|---|---|
| 1 | Air Conditioning | Cooling failures, compressor rattles, thermostats |
| 2 | Cleaning | Dusty corridors, trash bin clearance, room sweeping |
| 3 | Common Area | Broken lounge chairs, hallway tables |
| 4 | Common Kitchen | Microwaves, shared induction hobs, kitchen sinks |
| 5 | Electrical | Ceiling fans, lights, switchboards, wiring, fuses |
| 6 | Elevator | Lift breakdowns, button panel faults, erratic stops |
| 7 | Food/Mess | Dining hall quality, stale meals, food hygiene |
| 8 | Hostel Administration | Room allotment, identity cards, late passes |
| 9 | Hot Water | Geysers, boiler temperature, cold water in the morning |
| 10 | Internet | Wi-Fi dropouts, LAN ports, router signal loss |
| 11 | Laundry | Washing machines, dryers, spinner faults |
| 12 | Maintenance | Broken furniture, door hinges, cupboard handles, windows |
| 13 | Medical/First Aid | First aid kits, health emergencies, infirmary |
| 14 | Mosquito/Pest Control | Bedbugs, mosquito fogging, termite damage |
| 15 | Noise/Disturbance | Loud music, corridor noise during study hours |
| 16 | Parking | Bicycle stands, vehicle slots, gate tags |
| 17 | Plumbing | Leaking pipes, toilet flushes, clogged basins, faucets |
| 18 | Room/Facilities | Mattress replacement, balcony netting, room painting |
| 19 | Security | Lost keys, gate logs, guard assistance |
| 20 | Study Room | Air circulation, silent zone lights, desks |
| 21 | Waste Management | Garbage segregation, biological waste disposal |
| 22 | Water Cooler/Drinking Water | RO filter maintenance, drinking water coolers |

---

## Getting Started

### Prerequisites

- Python 3.12+
- Node.js 18+ and npm

### Step 1: AI Server

```bash
cd ai_server

# Create and activate a virtual environment (recommended)
python -m venv venv

# Windows
venv\Scripts\activate

# macOS / Linux
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Train the offline NLP model
python train_model.py

# Start the Flask API
python app.py
```

The Flask server runs on `http://127.0.0.1:5000`.

### Step 2: Web Application

Open a second terminal:

```bash
cd ui_app

# Install dependencies
npm install

# Create your environment file
# Windows:      copy .env.example .env
# macOS/Linux:  cp .env.example .env

# (Optional) Seed or reset demo accounts
node seed_demo.js --reset

# Start the server
npm start
```

The web interface is available at `http://localhost:3000`.

---

## Environment Variables

Configured in `ui_app/.env`.

| Variable | Default | Description |
|---|---|---|
| `AI_SERVER_URL` | `http://localhost:5000` | URL of the Flask NLP API |
| `SESSION_SECRET` | *(set your own)* | Secret used to sign session cookies |
| `PORT` | `3000` | Port for the Express server |
| `DB_VERBOSE` | `false` | Set to `true` to log raw SQL statements |

> Use a long, random value for `SESSION_SECRET` in any real deployment.

---

## Demo Credentials

Demo accounts are provisioned for presentation and evaluation.

| Role | User ID | Password | Context |
|---|---|---|---|
| Admin | `admin` | `admin123` | Full admin console |
| Student | `STU101` | `student123` | Student portal |
| Department | `dept_electrical` | `dept123` | Electrical unit |
| Department | `dept_plumbing` | `dept123` | Plumbing unit |
| Department | `dept_cleaning` | `dept123` | Cleaning unit |
| Department | `dept_internet` | `dept123` | Internet unit |
| Department | `dept_maintenance` | `dept123` | Maintenance unit |

> These are for local demos only. Change or remove them before any real deployment.

---

## Admin Operations

### Manual Student Provisioning
Go to **Students** (`/admin/students`) and provide a **Student ID** (e.g. `STU205`), **Date of Birth**, and **Initial Password**. The server checks uniqueness, hashes the password with bcrypt, and creates the account.

### Bulk Student Import (CSV)
Go to **CSV Import** (`/admin/students/import`) and upload a `.csv` file with this header:

```csv
student_id,dob,password
STU105,2005-03-12,welcome123
STU106,2004-11-20,welcome123
STU107,2005-07-04,welcome123
```

A sample file is included at `ui_app/sample_students.csv`. The importer checks for duplicate IDs (in-file and in the database), skips invalid rows, hashes passwords, and shows a full import summary.

### Department Provisioning
Go to **Departments** (`/admin/departments`). Names are validated server-side against the 22 categories from the active NLP model. Arbitrary names and case-insensitive duplicates are rejected.

---

## AI Server API

### Health Check

`GET /health`

```json
{
  "status": "ok"
}
```

### Classify Complaint

`POST /api/classify`

Headers: `Content-Type: application/json`

Request:

```json
{
  "complaint_text": "The ceiling fan in my room is not rotating and sparking"
}
```

Response:

```json
{
  "department_name": "Electrical"
}
```

---

## Demo Walkthrough

A 3–5 minute flow for presentations or recordings.

1. **Start both servers.** Run `python app.py` in the AI server terminal and `npm start` in the UI terminal.
2. **Student submits a complaint.**
   - Open `http://localhost:3000/login` and sign in as `STU101` / `student123`.
   - Enter *"The fan in my room is not working"* and click **Submit Complaint**.
3. **Verify classification.**
   - In the Flask terminal, point out `POST /api/classify HTTP/1.1 200`.
   - In the student portal, the new complaint shows an **Electrical** badge and status **Open**, with no manual selection.
4. **Department resolves it.**
   - In a private window, sign in as `dept_electrical` / `dept123`. Only Electrical complaints are listed.
   - Add the remark *"Technician has been assigned to inspect the fan."* and click **Save**.
   - Click **Resolve**, confirm the dialog, and the status becomes **Resolved**.
5. **Student sees the update.** Refresh the student dashboard to see **Resolved** with the remark.
6. **Admin reopens it.**
   - Sign in as `admin` / `admin123` and open **Complaints** (`/admin/complaints`).
   - Click **Reopen** on the resolved complaint and confirm.
   - The status returns to **Open**, and the complaint reappears in the student's active queue.

---

## Testing

Automated tests are in `ui_app/tests/`. Run them from the `ui_app` directory:

```bash
cd ui_app

node tests/test_auth.js                 # Phase 5: Authentication and RBAC
node tests/test_student_phase6.js       # Phase 6: Student flow and NLP integration
node tests/test_department_phase7.js    # Phase 7: Department isolation and resolution
node tests/test_admin_phase8.js         # Phase 8: Admin management and CSV ingestion
node tests/test_ui_phase9.js            # Phase 9: UI screen rendering
node tests/test_security_phase10.js     # Phase 10: Security and SQL injection audit
node tests/test_integration_phase11.js  # Phase 11: End-to-end workflow and resilience
```