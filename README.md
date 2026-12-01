# ClinIQ — Smart Hospital Platform

> An AI-assisted, ABDM/ABHA-ready outpatient (OPD) and inpatient clinical operating system orchestrating the complete hospital journey — from **digital registration & triage** to **Doctor Copilot, CPOE diagnostics, local PyTorch imaging AI, pharmacy dispensing, billing, and discharge**.

<p align="center">
  <b>Reception / Patient Check-In → AI Triage → Doctor Copilot (First Consult) → Labs & Imaging / External Uploads → 1-Click E-Consult → Report Review → Pharmacy → Billing & Discharge</b>
</p>

---

## 1. Quick Start with Docker (Recommended for Team)

### Prerequisites
- **Git**
- **Docker Desktop** (or Docker Engine + Docker Compose v2) running on Windows, macOS, or Linux

### Step 1: Pull the Latest Code
```bash
git clone https://github.com/WCTHLS/smart-hospital-platform.git
cd smart-hospital-platform
git checkout feature/cliniq-ui-upgrade
git pull origin feature/cliniq-ui-upgrade
```

### Step 2: Optional `.env` Configuration (AI & Payments)
Docker Compose works **out of the box** with deterministic clinical fallbacks even without any API keys.

If you want cloud LLM features (**Azure OpenAI `gpt-4.1-mini`** for Copilot chat, Ambient SOAP notes, and smart lab/Rx suggestions), create a `.env` file in the repository root:

```env
AI_ENABLED=true
OPENAI_API_KEY=<your-azure-openai-or-openai-key>
AZURE_OPENAI_ENDPOINT=https://cliniqapi.openai.azure.com/openai/v1
AZURE_OPENAI_MODEL=gpt-4.1-mini

# Optional Razorpay test checkout (false = instant direct mock payment completion)
RAZORPAY_ENABLED=false
```

### Step 3: Build & Start All Services
```bash
docker compose up -d --build
```

What this starts automatically:
- **`db`** — PostgreSQL 16 (exposed on host port `55432`)
- **`redis`** — Redis 7 cache & event broker (`6379`)
- **`backend`** — FastAPI API + PyTorch / Whisper ML pipeline (`8000`); **automatically seeds all hospital master data on startup** (15 doctors + Mon–Sun OPD schedules, 2 triage nurses, lab technicians, pharmacists, receptionist, care team coordinator, inventory manager, administrator, pharmacy stock, and central inventory) with **zero pre-seeded patients** so teams start with a clean patient queue.
- **`frontend`** — React/Vite production bundle served via Nginx (`5173`), proxying `/api/`, `/ws/`, and `/uploads/` directly to `backend`
- **`pgadmin`** — PostgreSQL web UI (`5050`)
- **`ollama`** — Optional local LLM container (`11434`)

*(Note: The first backend build downloads Python ML dependencies such as `torch`, `torchvision`, `torchxrayvision`, `monai`, `faster-whisper`, and `speechbrain`, which can take a few minutes.)*

### Step 4: Start Using the App (No Manual Admin/Staff Setup Needed)
Because doctors, nurses, operational staff, pharmacy stock, and inventory are seeded automatically when `backend` boots, **your team does NOT need to manually create staff accounts or seed demo patients**. Just open **http://localhost:5173** and start registering or checking in real/test patients via Reception or the Patient Portal.

To check service logs or verify everything is healthy:
```bash
docker compose ps
docker compose logs -f backend
```

---

## 2. Service URLs

| Service | URL | Notes |
|---------|-----|-------|
| **ClinIQ Web App (Frontend)** | http://localhost:5173 | Main entry point for all staff & patient portals |
| **Backend API & Swagger Docs** | http://localhost:8000/docs | Interactive FastAPI OpenAPI documentation |
| **pgAdmin (Database UI)** | http://localhost:5050 | Email: `admin@aarogya.org` · Password: `admin` |
| **PostgreSQL Direct** | `localhost:55432` | DB / User / Password: `aarogya` |

---

## 3. How to Log In & Use the Application

### Staff Login — http://localhost:5173/login
Select the role tab at the top (or open **More Staff Roles**), type the staff member name (e.g., `Dr. Ananya Mehta`), and enter PIN **`1234`** (or demo password **`cliniq`**):

| Role | Workspace Route | Sample Pre-Seeded Accounts | Password / PIN |
|------|----------------|----------------------------|----------------|
| **Doctor** | `/copilot` | `Dr. Ananya Mehta` (General Medicine), `Dr. Neha Nair` (Orthopaedics), `Dr. Vikram Rao` (Cardiology) | `1234` or `cliniq` |
| **Nurse (Triage Desk)** | `/triage` | `Priya Sharma`, `Amit Patel` | `1234` or `cliniq` |
| **Reception Desk** | `/reception` | `Reception Desk` | `1234` or `cliniq` |
| **Lab Technician** | `/lab` | `Lab Technician`, `Sunita Rao` | `1234` or `cliniq` |
| **Radiology** | `/radiology` | Any staff user (e.g., `Administrator`) | `1234` or `cliniq` |
| **Pharmacy** | `/pharmacy` | `Pharmacy Desk`, `Ramesh Patel` | `1234` or `cliniq` |
| **Inventory** | `/inventory` | `Inventory Manager` | `1234` or `cliniq` |
| **Care Team** | `/care-team` | `Care Team Coordinator` (or any staff user; Nurses have read-only access) | `1234` or `cliniq` |
| **Admin / Command Center** | `/admin`, `/command` | `Administrator` | `1234` or `cliniq` |

### Patient Portal Login — http://localhost:5173/patient/login
- Register a new patient via **Reception (`/reception`)** or **Patient Check-In (`/patient/checkin`)**, or log in using a patient's mobile number with demo password **`cliniq`**, **`1234`**, or **`demo`**.

---

## 4. End-to-End Clinical Workflow

1. **Booking / Check-In (`/reception` or `/patient`)**: Book an appointment or register a walk-in patient and check them in.
2. **Nurse Triage (`/triage`)**: Click **`Start Triage`** in the Triage Queue to jump directly to vitals, chief complaint, pain score, and ESI acuity assignment, then submit to route to the attending doctor.
   - *RBAC*: Nurses can edit triage inputs at `/triage` and have read-only access in Patients (`/copilot` directory), Care Team (`/care-team`), and other departments.
3. **Doctor First Consult (`/copilot`)**: Select the patient from **First Consult**, capture clinical notes / Ambient SOAP dictation, and order **Labs** (Pathology/Cardiology) or **Imaging** (X-Ray/CT/MRI) from the separated CPOE tabs or AI suggestions.
4. **Diagnostics / External Upload (`/lab`, `/radiology`, or `/patient`)**:
   - Lab/Radiology technicians can confirm, collect samples, and publish results.
   - Patients can also upload external X-rays/reports directly in **My Lab Reports** (status shows **`Uploaded · Pending Review`** until reviewed).
5. **1-Click Follow-Up E-Consult (`/patient`)**: Once all diagnostic reports for a visit are ready, clicking **`Online E-Consult (₹0)`** immediately routes a review request directly to the attending doctor's **Report Review** tab without re-picking a slot.
6. **Doctor Report Review (`/copilot`)**: Inspect uploaded scans in the **`Imaging`** tab (`Open Scan` lightbox + **`Analyze Latest Scan with Local AI`** using TorchXRayVision DenseNet-121 + Grad-CAM++), prescribe medications, and click **Complete & Discharge**.
   - Once discharged, the patient's Free Follow-Up banner automatically clears and the visit updates to **`Reviewed by Doctor`**.
7. **Pharmacy & External Purchase (`/pharmacy` & `/patient`)**: Patients can pay & generate a pharmacy pickup token, or choose **`Bought Outside / Discard`** on a prescription to release reserved hospital stock.

---

## 5. Updating After New `git pull` & Troubleshooting

### Pull Latest Changes and Rebuild Docker Containers
Whenever new code is pushed to `feature/cliniq-ui-upgrade`:
```bash
git pull origin feature/cliniq-ui-upgrade
docker compose up -d --build
```

### Common Fixes
- **Browser shows old UI after rebuild**: Hard-refresh the page with **`Ctrl + Shift + R`** (`Cmd + Shift + R` on macOS).
- **Reset database completely to fresh seeded state**:
  ```bash
  docker compose down -v
  docker compose up -d --build
  ```
- **Re-seed staff/inventory manually without wiping DB**:
  ```bash
  docker compose exec backend python -m app.seed
  ```

---

## 6. AI & ML Stack Overview

| Capability | Engine |
|-----------|--------|
| **Clinical Copilot, Ambient SOAP & Suggestions** | Azure OpenAI (`gpt-4.1-mini`, configurable via `.env`), Ollama (`llama3.2`), or deterministic clinical fallback |
| **X-Ray & Scan Pathology Detection** | Local PyTorch **TorchXRayVision (`DenseNet-121`)** + **Grad-CAM++** heatmaps |
| **CT / MRI & DICOM Analysis** | **MONAI** + `pydicom` |
| **Live Consultation Speech-to-Text** | Local offline **`faster-whisper`** |
| **Speaker Turn Diarization** | Local **SpeechBrain `ECAPA-TDNN`** speaker embeddings |

---

## 7. Local Development (Without Docker)

```bash
# 1) Backend (FastAPI + SQLite by default)
cd backend
python -m venv .venv
# Windows: .venv\Scripts\Activate.ps1   |   macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python -m app.seed
python -m uvicorn app.main:app --reload   # http://localhost:8000

# 2) Frontend (new terminal)
cd frontend
npm install
npm run dev                               # http://localhost:5173
```

---

## Repository Layout

```text
smart-hospital-platform/
├── backend/            # FastAPI backend, SQLAlchemy models, AI gateway & ML pipelines
├── frontend/           # React 18 + Vite + Tailwind CSS HUD application & Nginx config
├── docker-compose.yml  # Full stack orchestration (Postgres, Redis, Backend, Frontend, Ollama, pgAdmin)
├── .env.example        # Sample environment configuration
├── TEAM_GUIDE.md       # Patient Portal integration & DB seeding notes
└── docs/               # Companion architecture documentation
```
