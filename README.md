# ExamGuard — Online Exam & AI Proctoring System

A full-stack MERN web application for conducting secure online examinations with **client-side AI facial proctoring**, **anti-cheat browser lockdown**, **real-time Socket.IO monitoring**, **offline-resilient answer syncing**, **AI-assisted descriptive answer grading**, and **PDF reporting**.

- **Live Frontend (Vercel):** https://online-exam-and-proctoring-system-black.vercel.app
- **Live Backend API (Render):** https://examguard-api-z6ku.onrender.com/api/v1/health

---

## Key Features

### Role-Based Portals & Authentication
- **3 Roles:** `Admin`, `Proctor` (requires Admin approval), and `Student` (single System Admin enforced at schema level).
- **Email + OTP Verification:** Two-step registration with 6-digit OTP email verification (`Nodemailer` SMTP) and password setup.
- **Google OAuth 2.0:** Authorization Code Flow with CSRF state tracking and configurable institutional domain restriction (`@bvmengineering.ac.in`).
- **JWT + HttpOnly Cookies:** Bearer token and cross-origin cookie support (`SameSite=None; Secure` in production).

### AI Proctoring & Anti-Cheat System
- **Client-Side Face Recognition (`@vladmandic/face-api`):**
  - Pre-exam face registration (`User.faceReference` 128-d descriptor + registration photo).
  - Mandatory pre-exam & refresh-resume identity verification modal (`ExamFaceVerificationModal`).
  - Continuous webcam monitoring every `500 ms` using `tinyFaceDetector`, `faceLandmark68Net`, and `faceRecognitionNet` (Euclidean distance threshold `< 0.62`):
    - **No Face:** Locks exam controls and triggers a 10-second auto-submit countdown.
    - **Multiple Faces:** Captures snapshot, logs violation, alerts proctor, and enforces limit.
    - **Face Mismatch:** Captures snapshot after 3 consecutive mismatched frames and alerts proctor.
- **Browser Lockdown (`useAntiCheat`):**
  - **Tab Switch & Window Focus Detection:** Page Visibility API (`visibilitychange`) + `window.blur`.
  - **Fullscreen Enforcement:** Prompts fullscreen on exam start (`F11` restore support) and locks controls on exit.
  - **Input & Tools Prevention:** Blocks copy/cut/paste, right-click context menu, and shortcuts (`F12`, `F10`, `F5`, `PrintScreen`, `Ctrl+Shift+I/J/C`, `Ctrl+U/S/P/A`), plus window-size DevTools heuristic.
  - **Multi-Monitor / Screen Mirroring Detection:** Chromium Window Management API (`getScreenDetails` / `screen.isExtended`) + screen coordinate checks with a 10-second countdown.
- **Offline Queue Resilience (`useOfflineQueue`):**
  - Buffers answers and violation events in `localStorage` during network drops, probes `/api/v1/health`, and flushes automatically on reconnect.

### Real-Time Monitoring, Grading & Reporting
- **Live Proctor Dashboard (`Socket.IO`):** Real-time student status heartbeats, live violation alerts with webcam snapshots, direct proctor-to-student warnings, and remote force-submit.
- **Exam & Question Management:** Draft/Publish/Active/Completed lifecycle cron (`initExamLifecycleCron`), single/multi-correct MCQs (with per-student question/option shuffling), descriptive questions, and Cloudinary question image uploads.
- **Automated & AI Grading:** Instant MCQ auto-grading, **Google Gemini** descriptive answer evaluation with score + feedback (`evaluateDescriptiveAnswer`), manual proctor score overrides, and result release emails.
- **Analytics & PDF Reports:** Role-specific analytics dashboards and downloadable PDF reports (`jsPDF` + `html2canvas`) for student results and violation audits.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router DOM 7, Axios, Socket.IO Client, React Hot Toast |
| **AI & Media** | `@vladmandic/face-api` (TensorFlow.js), WebRTC `getUserMedia`, HTML5 Canvas, Cloudinary |
| **Reporting** | `jsPDF`, `html2canvas` |
| **Backend** | Node.js, Express 5, Mongoose 9, Socket.IO, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS |
| **External Services** | MongoDB Atlas, Google OAuth (`google-auth-library`), Google Gemini (`@google/generative-ai`), Nodemailer (SMTP) |
| **Hosting** | Vercel (Frontend SPA) + Render (Backend & WebSockets) |

---

## Project Structure

```text
Online-Exam-and-Proctoring-System/
├── render.yaml                     # Render backend Blueprint configuration
├── .gitignore
├── client/                         # Vite + React frontend
│   ├── vercel.json                 # Vercel SPA rewrite rules
│   ├── public/
│   │   └── models/                 # face-api neural network weight shards & manifests
│   └── src/
│       ├── components/             # Auth, common UI, dashboard, exam & proctor components
│       ├── context/                # AuthContext, SocketContext
│       ├── hooks/                  # useAntiCheat, useFaceDetection, useExamTimer, useOfflineQueue, useSocket
│       ├── pages/                  # Admin, Proctor, Student, Auth & Shared pages
│       ├── services/               # Axios API services & PDF generator
│       ├── styles/                 # Page & exam stylesheets
│       └── utils/                  # Constants (API_URL, SOCKET_URL) & validators
└── server/                         # Express + Socket.IO backend
    ├── server.js                   # App entry, middleware, Socket.IO server & lifecycle cron
    ├── config/                     # MongoDB connection & admin seeding
    ├── controllers/                # Auth, Google OAuth, Users, Exams, Questions, Submissions, Violations, Analytics
    ├── middleware/                 # JWT auth, role authorization, validation, error handler
    ├── models/                     # User, PendingRegistration, Exam, Question, Submission, Violation
    ├── routes/                     # REST API v1 route definitions
    └── utils/                      # Cookie/CORS helpers, Cloudinary, Email, Gemini grading, Lifecycle cron
```

---

## Local Setup

### Prerequisites
- **Node.js** (v20+ recommended) & **npm**
- **MongoDB** (local instance or MongoDB Atlas URI)
- Optional for full features: **Cloudinary** account, **Gmail App Password** (SMTP), **Google OAuth 2.0** credentials, and **Google Gemini API key**

### 1. Clone the Repository
```bash
git clone https://github.com/TakshilKathiriya/Online-Exam-and-Proctoring-System.git
cd Online-Exam-and-Proctoring-System
```

### 2. Configure Backend (`server/.env`)
```bash
cd server
npm install
cp .env.example .env
```
Update `server/.env` with your values (see [server/.env.example](server/.env.example)):
```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/exam_proctoring

JWT_SECRET=your_32_plus_char_secret
JWT_EXPIRE=7d
JWT_COOKIE_EXPIRE=7

ADMIN_EMAIL=admin@bvmengineering.ac.in
ADMIN_PASSWORD=Admin@123456
ADMIN_NAME=System Admin

CLIENT_URL=http://localhost:5173

# Optional Integrations
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_CALLBACK_URL=http://localhost:5000/api/v1/auth/google/callback
ALLOW_ANY_GOOGLE_DOMAIN=false

CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_EMAIL=...
SMTP_PASSWORD=...
FROM_EMAIL=noreply@examproctoring.com
FROM_NAME=Exam Proctoring System

GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.5-flash
```

### 3. Configure Frontend (`client/.env`)
```bash
cd ../client
npm install
cp .env.example .env
```
Set `VITE_API_URL` in `client/.env` (see [client/.env.example](client/.env.example)):
```env
VITE_API_URL=http://localhost:5000/api/v1
```

### 4. Run in Development
Start the backend and frontend in separate terminals:
```bash
# Terminal 1 — Backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client
npm run dev
```

### Available Scripts
- **Frontend (`client/`):** `npm run dev`, `npm run build`, `npm run lint`, `npm run preview`
- **Backend (`server/`):** `npm run dev` (nodemon), `npm start` (production)

---

## API & Real-Time Overview

### REST API (`/api/v1`)
| Prefix | Purpose |
| :--- | :--- |
| `/api/v1/health` | Server & MongoDB health check |
| `/api/v1/auth` | OTP registration, login, logout, profile, face reference, Google OAuth |
| `/api/v1/users` | Admin user management & proctor approve/reject |
| `/api/v1/exams` | Exam CRUD, publish, and nested question CRUD/reordering |
| `/api/v1/submissions` | Start exam, save answers, log violations, submit, AI evaluation, score overrides, publish results |
| `/api/v1/violations` | Exam/submission violation logs & review acknowledgement |
| `/api/v1/analytics` | Role-scoped analytics for Admin, Proctor, Student & individual exams |

### Socket.IO Events
- **Room Join/Leave:** `join_exam_room`, `leave_exam_room`
- **Student → Proctor:** `student_heartbeat` (`student_status_update`), `new_violation` (`violation_alert`), `disconnect` (`student_disconnected`)
- **Proctor → Student:** `proctor_send_warning` (`proctor_warning`), `proctor_force_submit` (`force_submit_command`)

---

## Deployment Architecture (Vercel + Render)

- **Frontend (`client/`) on Vercel:** Uses [client/vercel.json](client/vercel.json) for SPA routing while serving `/assets/*` and `/models/*` directly. Set `VITE_API_URL` to `https://<your-render-url>/api/v1`.
- **Backend (`server/`) on Render:** Configured via [render.yaml](render.yaml) (`plan: free`, `healthCheckPath: /api/v1/health`, `trust proxy` enabled, cross-origin CORS + `SameSite=None; Secure` cookies). Set `NODE_ENV=production` and `CLIENT_URL` to your Vercel URL (no trailing slash).
- **Database:** MongoDB Atlas (`0.0.0.0/0` network access enabled for Render dynamic IPs).
