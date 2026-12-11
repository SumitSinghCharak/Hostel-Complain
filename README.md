# Hostel Complaint Management System

An institutional web platform featuring **offline NLP-based automatic department routing** and **Role-Based Access Control (RBAC)**. Built with a decoupled two-tier architecture: an offline machine learning Python Flask API for complaint classification, paired with a modern Node.js/Express web application.

---

## 1. Description

### Problem
In conventional campus hostels, students submitting maintenance grievances must manually select a target department from long dropdown menus. Students frequently misclassify complaints (e.g., categorizing an air conditioner or exhaust fan issue under "General Maintenance" instead of "Electrical"), causing bureaucratic delays, manual rerouting, and unresolved student issues.

### Solution
This application eliminates manual department selection entirely. When a student describes their issue in natural English, the Node.js server sends the text to an offline Python Flask service running a trained TF-IDF vectorizer and machine learning classifier. The complaint is instantly categorized and routed to the correct maintenance unit in SQLite.

### Architectural Separation
The system strictly enforces a decoupled two-layer architecture:
- **`ai_server/`**: Python Flask microservice responsible **only** for natural language inference and health status. Does not touch the database, sessions, or frontend.
- **`ui_app/`**: Node.js/Express web server responsible for authentication, session lifecycle, role-based authorization, database transactions (SQLite), administrative functions, CSV imports, and server-side rendering (EJS).

---

## 2. Features

- **Offline NLP Classification**: Completely self-hosted; requires no external APIs (no OpenAI, Gemini, or internet dependency).
- **Automated Department Routing**: Complaints submitted by students are classified purely via Machine Learning without regex or keyword matching.
- **Student Portal**: Streamlined complaint submission (no department dropdowns), real-time progress tracking, status badges, and inspection remarks.
- **Department Portal**: Department-scoped complaint queue, inline inspection remark authoring, and resolution workflow (`Open -> Resolved`).
- **Executive Admin Console**: Global system KPI metrics, complaint monitoring, manual student onboarding, bulk CSV student ingestion, department account provisioning, and complaint reopening (`Resolved -> Open`).
- **Role-Based Access Control (RBAC)**: Strict permission boundaries separating `Student`, `Department`, and `Admin` users.
- **Dual Status Transition Model**:
  - Departments can only transition complaints: `Open -> Resolved`.
  - Admins can only transition complaints: `Resolved -> Open`.
  - Admins cannot resolve complaints; Departments cannot reopen complaints.
- **Bulk CSV Student Import**: Validated ingestion with duplicate detection (in-file and database), format checking, and salted bcrypt password hashing.
- **Modern Enterprise SaaS UI**: Google Font Inter typography, department-specific tint badges, accessible confirmation dialogs, micro-interactions, and zero emojis.

---

## 3. Technology Stack

### AI Server (`ai_server/`)
- **Python 3.12+**
- **Flask** & **Flask-CORS**: Lightweight HTTP API layer.
- **scikit-learn**: TF-IDF feature extraction and Logistic Regression classification.
- **pandas**: Dataset processing and balanced stratified splits.
- **joblib**: Model artifact serialization (`.pkl`).

### Web Application (`ui_app/`)
- **Node.js** & **Express.js**: Backend server and routing framework.
- **EJS**: Modular server-rendered view templates.
- **SQLite** (`better-sqlite3`): Local relational database with foreign keys and parameterized statements.
- **bcryptjs**: Salted password hashing (cost factor 10).
- **express-session**: Secure HTTP-only cookie sessions.
- **multer** & **csv-parser**: Streaming multipart CSV file processing.
- **Vanilla CSS**: Custom enterprise design system with custom CSS properties.

---

## 4. Architecture & Data Flow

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
       Predicted Department JSON
                  ↓
          ui_app (Node.js)
                  ↓
        Persisted to SQLite
                  ↓
  Routed to Assigned Department Queue
```

---

## 5. Supported Categories & Dynamic Department Sync

The machine learning pipeline supports 22 distinct institutional complaint categories dynamically discovered from the trained model:

1. **Air Conditioning** - AC cooling failures, compressor rattles, thermostats
2. **Cleaning** - Dusty corridors, trash bin clearance, room sweeping
3. **Common Area** - Broken study lounge chairs, hallway tables, common spaces
4. **Common Kitchen** - Microwave ovens, shared induction hobs, kitchen sinks
5. **Electrical** - Ceiling fans, lights, switchboards, wiring, fuses
6. **Elevator** - Lift breakdowns, button panel malfunctions, erratic stops
7. **Food/Mess** - Dining hall quality, stale meals, food service hygiene
8. **Hostel Administration** - Room allotment queries, identity cards, late passes
9. **Hot Water** - Geysers, boiler temperature, cold morning water
10. **Internet** - Wi-Fi dropouts, LAN ethernet ports, router signal loss
11. **Laundry** - Washing machines, dryers, spinner malfunctions
12. **Maintenance** - Broken furniture, door hinges, cupboard handles, windows
13. **Medical/First Aid** - First aid kits, health emergency support, infirmary
14. **Mosquito/Pest Control** - Bedbug infestations, mosquito fogging, termite damage
15. **Noise/Disturbance** - Loud music, corridor disruptions during study hours
16. **Parking** - Bicycle stands, vehicle parking slots, security gate tags
17. **Plumbing** - Leaking pipes, toilet flushes, clogged washbasins, faucets
18. **Room/Facilities** - Mattress replacement, balcony netting, room painting
19. **Security** - Lost keys, gate logs, security guard assistance
20. **Study Room** - Study room air circulation, silent zone lights, desks
21. **Waste Management** - Garbage segregation, biological waste disposal
22. **Water Cooler/Drinking Water** - RO filter maintenance, drinking water coolers

Department creation in the Admin Console is synchronized with these model categories without regex or keyword heuristics.

---

## 6. Installation & Setup

### Prerequisites
- Python 3.12+ installed
- Node.js 18+ and npm installed

---

### Step 1: Set Up & Run the AI Server

```powershell
cd d:\web\HostelComplain1\ai_server

# 1. Create a virtual environment (optional but recommended)
python -m venv venv

# Windows activation:
venv\Scripts\activate
# macOS/Linux activation:
# source venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Train the offline NLP model
python train_model.py

# 4. Start the Flask NLP API
python app.py
```
*The Flask server starts on `http://127.0.0.1:5000`.*

---

### Step 2: Set Up & Run the UI Application

Open a second terminal window:

```powershell
cd d:\web\HostelComplain1\ui_app

# 1. Install Node.js dependencies
npm install

# 2. Configure Environment Variables
# Copy .env.example to .env (already configured by default)
copy .env.example .env

# 3. (Optional) Initialize or reset demo accounts
node seed_demo.js --reset

# 4. Start the Node.js server
npm start
```
*The web interface is accessible at `http://localhost:3000`.*

---

## 7. Environment Variables (`ui_app/.env`)

| Variable | Default Value | Description |
|---|---|---|
| `AI_SERVER_URL` | `http://localhost:5000` | URL of the Python Flask NLP API |
| `SESSION_SECRET` | `hostel_complaint_mgmt_production_secret_key_8923` | Secret key for signing session cookies |
| `PORT` | `3000` | Port for the Node.js Express web server |
| `DB_VERBOSE` | `false` | Set to `true` to print raw SQL statements to console |

---

## 8. Default Demo Credentials

The database automatically provisions default accounts for presentation and evaluation:

| Portal | Role | User ID | Password | Department / Context |
|---|---|---|---|---|
| **Admin** | Admin | `admin` | `admin123` | Full administrative console |
| **Student** | Student | `STU101` | `student123` | Student ID: `STU101` |
| **Department** | Department | `dept_electrical` | `dept123` | Electrical Unit |
| **Department** | Department | `dept_plumbing` | `dept123` | Plumbing Unit |
| **Department** | Department | `dept_cleaning` | `dept123` | Cleaning Unit |
| **Department** | Department | `dept_internet` | `dept123` | Internet Unit |
| **Department** | Department | `dept_maintenance`| `dept123` | Maintenance Unit |

---

## 9. Administrative Operations

### Manual Student Provisioning
Navigate to **Students** (`/admin/students`) in the Admin console:
- Provide **Student ID** (e.g. `STU205`), **Date of Birth**, and **Initial Password**.
- The server validates uniqueness, salts and hashes the password with bcrypt, and registers the account.

### Bulk Student Import via CSV
Navigate to **CSV Import** (`/admin/students/import`):
- Upload a standard `.csv` file.
- Expected header schema:
  ```csv
  student_id,dob,password
  STU105,2005-03-12,welcome123
  STU106,2004-11-20,welcome123
  STU107,2005-07-04,welcome123
  ```
- A sample file is provided at `ui_app/sample_students.csv`.
- The system checks for duplicate IDs (in-file and against database), skips invalid rows, securely hashes passwords, and displays a comprehensive import breakdown.

### Department Provisioning
Navigate to **Departments** (`/admin/departments`):
- Department names are strictly validated server-side against the 22 supported categories discovered dynamically from the active NLP model. Arbitrary department names or duplicates (case-insensitive) are rejected.

---

## 10. AI Server API Reference

### Health Check
- **Endpoint**: `GET /health`
- **Response**:
  ```json
  {
    "status": "ok"
  }
  ```

### Classify Complaint
- **Endpoint**: `POST /api/classify`
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "complaint_text": "The ceiling fan in my room is not rotating and sparking"
  }
  ```
- **Response**:
  ```json
  {
    "department_name": "Electrical"
  }
  ```

---

## 11. Recommended Live Demonstration Workflow (3–5 Minutes)

For video recordings or presentations, follow this flow across 4 windows:

1. **Terminal 1 (Flask)**: Start Flask with `python app.py`. Observe logs.
2. **Terminal 2 (Node UI)**: Start Node with `npm start`.
3. **Browser Window 1 (Student Portal)**:
   - Go to `http://localhost:3000/login`.
   - Sign in as Student: `STU101` / `student123`.
   - Enter complaint: *"The fan in my room is not working"*.
   - Click **Submit Complaint**.
4. **Flask Terminal Verification**:
   - Point to the Flask terminal showing `POST /api/classify HTTP/1.1 200` output.
5. **Student Portal Verification**:
   - Point to the new complaint row showing **Electrical** badge (predicted automatically without manual selection) and status **Open**.
6. **Browser Window 2 (Department Portal)**:
   - In a private/incognito window, sign in as `dept_electrical` / `dept123`.
   - Point out that only Electrical complaints are listed.
   - Enter remark: *"Technician has been assigned to inspect the fan."* and click **Save**.
   - Click **Resolve**, review the confirmation dialog, and confirm. Status updates to **Resolved**.
7. **Student Portal Refresh**:
   - Refresh the student dashboard. Status is now **Resolved** with the technician remark visible.
8. **Browser Window 3 (Admin Console)**:
   - Sign in as `admin` / `admin123`.
   - Navigate to **Complaints** (`/admin/complaints`).
   - Locate the resolved complaint, click **Reopen**, and confirm the prompt.
   - Status transitions back to **Open**.
   - Verify on the Student Portal that the complaint is back in the active queue.

---

## 12. Automated Test Suite

A complete automated test suite is included in `ui_app/tests/`:

```powershell
cd ui_app

# Run all test phases
node tests/test_auth.js              # Phase 5: Authentication & RBAC
node tests/test_student_phase6.js    # Phase 6: Student & NLP Integration
node tests/test_department_phase7.js # Phase 7: Department Isolation & Resolution
node tests/test_admin_phase8.js      # Phase 8: Admin Management & CSV Ingestion
node tests/test_ui_phase9.js         # Phase 9: UI Screen Rendering Verification
node tests/test_security_phase10.js  # Phase 10: Security & SQL Injection Audit
node tests/test_integration_phase11.js # Phase 11: End-to-End Workflow & Resilience
```