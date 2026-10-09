# Online Exam & Proctoring System — Build Plan

> **10 sequential tasks.** Each task builds on the previous one. Follow the order strictly.
> = Completed | = In Progress | = Not Started

---

## Task 1: Backend Foundation & Server Setup
**Status: DONE**

**Goal:** Express server running, MongoDB connected, all middleware and utilities in place.

**Files completed:**
- `server/server.js` — Express app, CORS, helmet, morgan, cookie-parser, rate limiting
- `server/config/db.js` — MongoDB connection + auto-seeds single admin on startup
- `server/.env` / `server/.env.example` — Environment variables
- `server/utils/apiResponse.js` — Standardized `sendSuccess()` / `sendError()` helpers
- `server/utils/asyncHandler.js` — Async wrapper to eliminate try/catch boilerplate
- `server/utils/constants.js` — App-wide constants (ROLES, EXAM_STATUS, etc.)
- `server/middleware/errorHandler.js` — Global error handler (Mongoose, JWT, validation errors)
- `server/middleware/rateLimiter.js` — Global (100/15min) + Auth (10/15min) rate limiters

**Done when:** `GET /api/v1/health` returns `{ success: true }` [DONE]

---

## Task 2: Authentication System (Backend + Frontend)
**Status: DONE**

**Goal:** Two-step email OTP registration → Set Password → Login with JWT. Role-based route protection. Google OAuth support.

**Registration flow implemented:**
1. `POST /register/send-otp` — Validates input, saves to `PendingRegistration` (TTL 10 min), sends OTP via email
2. `POST /register/verify-otp` — Verifies OTP, creates `User` in DB, issues JWT
3. `POST /set-password` — Sets password, flips `authProvider` to `local`

**Backend files:**
- `server/models/User.js` — Schema: name, email, password (bcrypt), role, authProvider, isVerified, isApproved, isActive, lastLogin
- `server/models/PendingRegistration.js` — Temp OTP store with TTL auto-expiry (10 min)
- `server/controllers/authController.js` — sendRegistrationOTP, verifyRegistrationOTP, resendOTP, login, setPassword, logout, getMe, updateProfile, changePassword
- `server/controllers/googleAuthController.js` — Google OAuth flow (initiate + callback)
- `server/controllers/userController.js` — Admin CRUD: getUsers, updateUser, deleteUser, approve/suspend
- `server/routes/authRoutes.js` — All auth routes (public + protected)
- `server/routes/userRoutes.js` — User management routes (admin only)
- `server/middleware/auth.js` — `protect` (JWT) + `authorize` (role check)
- `server/middleware/validate.js` — Input validation (express-validator)
- `server/utils/emailService.js` — Nodemailer OTP emails via Gmail SMTP
- `server/utils/googleOAuth.js` — Google token verification

**Frontend files:**
- `client/src/services/api.js` — Axios instance with base URL + auth interceptors
- `client/src/services/authService.js` — sendOTP, verifyOTP, resendOTP, login, logout, getMe
- `client/src/context/AuthContext.jsx` — Auth state, all auth actions
- `client/src/hooks/useAuth.js` — Hook to consume AuthContext
- `client/src/components/auth/LoginForm.jsx` — Login form
- `client/src/components/auth/RegisterForm.jsx` — Register form (name, email, role — no password)
- `client/src/components/auth/GoogleAuthButton.jsx` — Google OAuth trigger
- `client/src/components/auth/ProtectedRoute.jsx` — Route guard (auth + role + approval check)
- `client/src/pages/auth/LoginPage.jsx`
- `client/src/pages/auth/RegisterPage.jsx`
- `client/src/pages/auth/VerifyEmailPage.jsx` — OTP input with 6-digit boxes + resend
- `client/src/pages/auth/SetPasswordPage.jsx` — Password setup after OTP verification
- `client/src/pages/auth/GoogleCallbackPage.jsx` — OAuth callback handler

**Done when:** Full registration → OTP email → verify → set password → login → JWT session. Google OAuth working. Admin seeded on startup.

---

## Task 3: Layout & Dashboard Shells
**Status: DONE**

**Goal:** Role-based dashboards with navigation. Each role sees different UI.

**Files completed:**
- `client/src/components/layout/Navbar.jsx` — Top bar: logo, user menu, logout
- `client/src/components/layout/Sidebar.jsx` — Role-aware navigation links
- `client/src/components/layout/Footer.jsx` — Footer
- `client/src/components/layout/DashboardLayout.jsx` — Shell: Sidebar + Navbar + main content
- `client/src/components/common/{Button, Input, Modal, Loader, Card, Alert}.jsx` — Reusable UI atoms
- `client/src/pages/admin/AdminDashboard.jsx` — Admin dashboard shell
- `client/src/pages/student/StudentDashboard.jsx` — Student dashboard shell
- `client/src/pages/proctor/ProctorDashboard.jsx` — Proctor dashboard shell
- `client/src/pages/proctor/ProctorPendingPage.jsx` — Pending approval screen for proctors
- `client/src/pages/shared/NotFound.jsx` — 404 page
- `client/src/pages/shared/Unauthorized.jsx` — 403 page
- `client/src/index.css` — Full design system (CSS variables, dark theme, animations)

**Done when:** After login, each role sees their dashboard with working sidebar navigation, polished dark UI, and all shared pages working.

---

## Task 4: Exam Management (Proctor Creates Exams)
**Status: COMPLETED**

**Goal:** Proctors create and manage their own exams with questions (MCQ + descriptive), save as draft, and publish. Admin has a read-only oversight view of all exams across the system.

**Role responsibilities:**
- **Proctor** — create, edit, delete, publish their own exams and questions
- **Admin** — view all exams system-wide, can forcefully delete/unpublish any exam
- **Student** — read-only: sees published exams assigned to them

**Backend files:**
- `server/models/Exam.js` — Already exists: title, subject, code, duration, totalMarks, passingMarks, startTime, endTime, status (`draft` → `published` → `ongoing` → `completed`), proctoringRules, `createdBy` (ref: User with role `proctor`)
- `server/models/Question.js` — NEW: type (`mcq`/`descriptive`), questionText, options[], correctAnswer, referenceAnswer, marks, examId
- `server/controllers/examController.js` — Already started; update `authorize` guards:
  - `createExam`, `updateExam`, `deleteExam`, `publishExam` — `proctor` only (own exams)
  - `getExams` — `proctor` sees their own; `admin` sees all
  - `getExam` — `proctor` (owner) + `admin` + `student` (if published)
- `server/controllers/questionController.js` — NEW: addQuestion, getQuestions, updateQuestion, deleteQuestion, reorderQuestions — `proctor` (owner) only
- `server/routes/examRoutes.js` — Already exists; enforce `authorize('proctor', 'admin')` per action
- `server/routes/questionRoutes.js` — NEW: nested under `/exams/:examId/questions`, `proctor` only

**Frontend files:**
- `client/src/services/examService.js` — getExams, createExam, updateExam, deleteExam, publishExam API calls
- `client/src/pages/proctor/ManageExams.jsx` — NEW: Proctor's own exam list with status badges, create button, edit/delete/publish actions
- `client/src/pages/proctor/CreateExam.jsx` — NEW: 3-step wizard for proctor: (1) exam details, (2) add questions, (3) review & publish
- `client/src/pages/admin/ManageExams.jsx` — Admin oversight view: all exams across all proctors, read-only with force-delete option
- `client/src/components/exam/ExamForm.jsx` — Step 1 form: title, subject, duration, marks, schedule, proctoring settings
- `client/src/components/exam/QuestionForm.jsx` — Step 2 form: MCQ (4 options + correct answer) or descriptive (reference answer)
- `client/src/components/exam/ExamCard.jsx` — Exam tile with status badge, creator name, date, action buttons

**Done when:** Proctor can create an exam with ≥1 question, save as draft, and publish. Admin can view all exams. Published exams are visible to students.

---

## Task 5: Exam Taking Flow (Student — NPTEL-Style Interface)
**Status: DONE**

**Goal:** Students browse available exams and take them in a fully-featured, NPTEL/competitive-exam style interface: fixed header with live timer, one-question-at-a-time display, question navigation grid with visual states, anti-cheat monitoring indicators, and a confirmation-based submit flow.

---

### 5A — Backend

**Backend files:**
- `server/models/Submission.js` — NEW:
  - `studentId` (ref: User), `examId` (ref: Exam)
  - `answers: [{ questionId, type, response (String|Number|Array), savedAt }]`
  - `questionStates: [{ questionId, status: 'unvisited'|'unanswered'|'answered'|'marked'|'answered-marked' }]`
  - `totalScore`, `percentage`, `gradeLetter`
  - `status: 'in-progress'|'submitted'|'graded'`
  - `startedAt`, `submittedAt`, `timeSpent` (seconds), `tabSwitchCount`, `fullscreenExitCount`

- `server/controllers/submissionController.js` — NEW:
  - `startExam` — create new submission, enforce one-per-student-per-exam guard, return exam + questions (shuffled if configured)
  - `saveAnswer` — upsert a single answer by questionId, update questionState, timestamp
  - `updateQuestionState` — update state (answered, marked, visited) for a question
  - `submitExam` — calculate score (MCQ auto-grade), set status = submitted, save timeSpent
  - `getMySubmissions` — student's own history
  - `getSubmissionById` — detail for review/results page
  - `getExamSubmissions` — proctor/admin: all submissions for an exam

- `server/routes/submissionRoutes.js` — NEW nested routes:
  - `POST   /submissions/start/:examId` — start exam
  - `PUT    /submissions/:submissionId/answer` — save answer
  - `PUT    /submissions/:submissionId/state` — update question state
  - `PUT    /submissions/:submissionId/submit` — final submit
  - `GET    /submissions/my` — student's submissions
  - `GET    /submissions/:submissionId` — single submission detail
  - `GET    /submissions/exam/:examId` — all for an exam (proctor/admin)

---

### 5B — Frontend Components

**Services:**
- `client/src/services/submissionService.js` — `startExam`, `saveAnswer`, `updateQuestionState`, `submitExam`, `getMySubmissions`, `getSubmissionById`

**Pages:**
- `client/src/pages/student/AvailableExams.jsx` — REPLACE placeholder:
  - Fetch published, non-expired exams
  - Show exam cards: title, subject, duration, start/end time, question count, total marks
  - "Start Exam" button → confirm instructions modal → navigate to TakeExam

- `client/src/pages/student/TakeExam.jsx` — FULL EXAM INTERFACE (fullscreen, no sidebar/navbar):
  - Fixed top header
  - Left: question display area
  - Right: question navigation sidebar (sticky)
  - Bottom: navigation controls bar

**Hooks:**
- `client/src/hooks/useExamTimer.js` — countdown from `duration` minutes; persists remaining time in sessionStorage (survives refresh); calls `onExpire` callback at 0; exposes `{ timeRemaining, isWarning, isCritical }` (`isWarning` < 5 min, `isCritical` < 1 min)
- `client/src/hooks/useAntiCheat.js` — detects tab switch (Page Visibility API), fullscreen exit, copy-paste attempts; increments counts; calls `onViolation(type)` callback; returns `{ tabSwitchCount, fullscreenExitCount, isFullscreen }`

**Sub-components inside TakeExam:**

- `client/src/components/exam/ExamHeader.jsx` — fixed top bar:
  - Exam name, subject
  - Student name + roll number
  - Duration label
  - Live countdown timer (color-coded: green → yellow warning → red critical)
  - Fullscreen indicator icon + re-enter fullscreen button
  - Monitoring status badge ( Monitored)
  - `Submit Exam` primary button

- `client/src/components/exam/QuestionPanel.jsx` — question display card:
  - `Question N of Total` label
  - Question text (supports markdown/HTML)
  - Question type rendering:
    - `mcq` — radio buttons (A/B/C/D)
    - `msq` (multiple-select) — checkboxes
    - `numerical` — number input field
    - `truefalse` — True / False radio pair
    - `descriptive` — textarea
  - Answers auto-saved to local state on change
  - `Clear Response` link button below options

- `client/src/components/exam/NavigationPanel.jsx` — right sidebar:
  - Student name + avatar initial
  - Legend: Unvisited | Unanswered | Answered | Marked | Answered+Marked
  - Scrollable grid of question number buttons, each styled by `questionState`
  - Click any number → jump to that question

- `client/src/components/exam/ExamControls.jsx` — fixed bottom bar:
  - `← Previous`
  - `Mark for Review & Next`
  - `Clear Response`
  - `Save & Next →`
  - `→ Next` (navigate without saving)

- `client/src/components/exam/InstructionsPanel.jsx` — collapsible panel shown before exam starts / accessible via ℹ button:
  - Total questions, total marks, duration
  - Negative marking info
  - Allowed question types
  - Can revisit questions: Yes/No
  - Auto-submit on timer expiry warning
  - Tab switch / fullscreen exit warning

- `client/src/components/exam/AntiCheatOverlay.jsx` — non-blocking warning toast/overlay on violation:
  - Tab switch warning: "You switched tabs. This has been recorded."
  - Fullscreen exit warning: "Please return to fullscreen to continue."
  - Violation count badge in header
  - Does NOT block exam; only warns and counts

- `client/src/components/exam/SubmitModal.jsx` — confirmation modal on `Submit Exam`:
  - Summary table: Total | Answered | Unanswered | Marked for Review | Remaining Time
  - Warning: "Submission is final and cannot be undone."
  - `Cancel` + `Submit Exam` buttons
  - After submit: disable all inputs, show exam-submitted confirmation screen with score (if auto-graded)

---

### 5C — Question State Visual System

Each question number in the navigation panel must use a clearly distinct visual state:

| State | Colour / Style |
|---|---|
| Unvisited | Grey outline |
| Visited, unanswered | Red/orange fill |
| Answered | Green fill |
| Marked for review | Purple fill |
| Answered + Marked | Green with purple dot overlay |
| Current question | Blue ring / highlighted border |

---

### 5D — Timer Behavior

- Normal (> 5 min remaining): green, calm display
- Warning (≤ 5 min): yellow/amber, slightly pulsing
- Critical (≤ 1 min): red, bold, fast pulse animation
- At `00:00:00`: auto-call `submitExam` silently, show submitted screen

---

### 5E — UI Design Requirements

- Style: professional academic portal (NPTEL / GATE / university-style), **light background** (not dark mode)
- Fixed top header (height ~64px)
- Fixed right sidebar (question navigation, width ~280px)
- Scrollable left content area (question display)
- Fixed bottom controls bar
- Clean card-based question area with generous padding
- Accessible: all buttons labelled, keyboard navigable
- Mobile: collapse sidebar into a toggle-able drawer

---

**Done when:**
- Student can start an exam from `AvailableExams`, get redirected to fullscreen `TakeExam`
- Can answer MCQ / MSQ / Numerical / T-F / Descriptive questions
- Answers auto-save on Save & Next; persist when navigating back
- Question nav grid reflects correct visual state per question
- Timer counts down, changes color, auto-submits at 0
- Submit modal shows summary, submission recorded in DB
- Anti-cheat violations counted and shown as non-blocking warnings
- Confirmation screen shown after submit with score (if auto-gradeable)

---

---

## Task 6: AI Proctoring (Face Detection + Behaviour Monitoring)
**Status: COMPLETED**

**Goal:** During exams, webcam monitors student. Violations (no face, multiple faces, tab switch, fullscreen exit, copy/paste, devtools) are detected, logged to MongoDB, broadcast via Socket.io, and trigger warnings or auto-submit.

**Files completed:**
- `server/models/Violation.js` — Schema: studentId, examId, submissionId, type, severity, description, reviewed, createdAt
- `server/controllers/violationController.js` — getViolationsByExam, getViolationsBySubmission, getAllViolations, reviewViolation
- `server/routes/violationRoutes.js` — Mounted at `/api/v1/violations`
- `server/server.js` — Socket.io server with exam rooms (`exam_${examId}`), student status updates, heartbeat, violation alerts, warnings, and force-submit
- `server/controllers/submissionController.js` — `logViolation` handles violation counts, persists records to `Violation` collection, and enforces auto-submit thresholds (`tabSwitchLimit`, `noFaceCount`)
- `client/public/models/` — `face-api.js` neural net models downloaded (tiny_face_detector, face_landmark_68, face_recognition)
- `client/src/hooks/useFaceDetection.js` — Real-time face detection hook using `@vladmandic/face-api`
- `client/src/components/proctor/WebcamMonitor.jsx` — Camera feed overlay with active face boundary indicators and violation dispatcher
- `client/src/components/proctor/FaceRegistration.jsx` — Reference face capture component
- `client/src/pages/student/TakeExam.jsx` — Integrated `WebcamMonitor`, `useAntiCheat`, Socket broadcasting, violation banners, and threshold-based auto-submit

**Done when:** Webcam actively monitors student during exam, face counts & tab/fullscreen exits are detected and logged to DB, warnings appear in real time, and auto-submit triggers if limits are exceeded.

---

## Task 7: Proctor Live Monitoring Dashboard
**Status: COMPLETED**

**Goal:** Proctors observe active students in real time with webcam status, live alerts, and control actions (warnings & force-submit). Comprehensive violation logs with filter and review capabilities.

**Files completed:**
- `client/src/pages/proctor/MonitorExam.jsx` — Real-time student grid, live connection heartbeat indicators, instant violation pop-ins via Socket.io, proctor warning dispatch modal, and force-submit action
- `client/src/pages/proctor/ViolationLogs.jsx` — Filterable violation audit table (by exam, severity, violation type, review status), pagination, and proctor review/acknowledgement actions
- `client/src/pages/proctor/ExamSubmissions.jsx` — Proctor view of all submissions per exam
- `server/controllers/violationController.js` — `reviewViolation` to acknowledge violations
- `server/server.js` — Socket handlers for `proctor_send_warning`, `proctor_force_submit`, and `new_violation`

**Done when:** Proctors have a live dashboard with active student status cards, real-time alerts, warning dispatch, force-submit capability, and a full violation log viewer.

---

## Task 8: Auto-Grading & OpenAI Evaluation
**Status: COMPLETED**

**Goal:** MCQs and True/False graded instantly on submit. Descriptive answers evaluated exclusively by OpenAI API (`OPENAI_API_KEY`) with objective scores and written feedback. Manual grade override by proctors/admins with dynamic recalculation, result publishing, and violation snapshots stored exclusively in Cloudinary.

**What is completed:**
- **Cloudinary-Exclusive Snapshots:** `server/utils/cloudinary.js` uploads violation incident frames directly to Cloudinary (`exam_proctoring/violations`) without any local disk storage fallback.
- **OpenAI Descriptive Grading Engine:** `server/utils/gradingEngine.js` uses OpenAI API exclusively (`process.env.OPENAI_API_KEY`, model `gpt-4o-mini`) with JSON schema output (`score`, `feedback`), structured prompts comparing student answers against reference answers, and strict score clamping (0 to max marks). No rubric/keyword evaluator fallback.
- **Submission Schema:** `server/models/Submission.js` enhanced with `aiScore`, `aiFeedback`, and `evaluatedAt` fields per answer.
- **Submission Controller Pipeline:**
  - `finaliseSubmission`: Evaluates all descriptive answers with OpenAI upon exam submission, adds descriptive scores into total score, percentage, and grade letter (`A+` to `F`).
  - `reEvaluateSubmission`: `POST /api/v1/submissions/:submissionId/re-evaluate` allows proctors and admins to re-run OpenAI grading on any submitted exam.
  - `overrideScore`: Allows proctor to override individual question marks and feedback, preserving AI scores for untouched descriptive questions while dynamically recalculating total score, percentage, and letter grade.
  - `publishResults`: `PUT /api/v1/submissions/exam/:examId/publish-results` unlocks scores for students.
- **Proctor Review UI:** `client/src/pages/proctor/ExamSubmissions.jsx` displays an OpenAI Evaluation card per descriptive question (`aiScore` and `aiFeedback`), provides a `Re-evaluate AI` action button, and displays active overrides.
- **Student Exam Review:** `client/src/pages/student/ExamReview.jsx` displays AI Evaluator Feedback blocks, AI Score badges, and proctor override remarks.
- **Admin Exam Results:** `client/src/pages/admin/ExamResults.jsx` displays system-wide results with override support.

---

## Task 9: Analytics Dashboard & PDF Reports
**Status: COMPLETED**

**Goal:** Dynamic analytics dashboards for Admin, Proctor, and Student (replacing mock placeholder data). Downloadable PDF result cards and violation audit reports.

**What is completed:**
- **Analytics Controller & Routes:**
  - `server/controllers/analyticsController.js` and `server/routes/analyticsRoutes.js`:
    - `GET /api/v1/analytics/admin` — Total students/proctors/admins, total exams (draft/published/active/completed), submission counts, system pass rate, aggregate average score, violation breakdown, and 6-month trends.
    - `GET /api/v1/analytics/proctor` — Proctor-scoped exam counts, active exams, pass rates, average scores, and per-exam stats.
    - `GET /api/v1/analytics/student` — Student-scoped exam summary, score trajectory, grade distribution, and upcoming exams.
    - `GET /api/v1/analytics/exam/:examId` — Per-exam score distribution (10% buckets), pass/fail ratio, average time spent, violation frequencies, and top violators list.
- **Frontend Dashboard Data Integration:**
  - `client/src/services/analyticsService.js` — Client API service communicating with analytics endpoints.
  - `client/src/pages/admin/AdminDashboard.jsx` — Dynamic metric cards, score distribution bar charts, registration/exam trends, and recent activity.
  - `client/src/pages/proctor/ProctorDashboard.jsx` — Live analytics cards (pass rate, avg score, total violations, active exams) and recent violation alerts.
  - `client/src/pages/student/StudentDashboard.jsx` — Real-time performance summary, SVG score trajectory line chart, grade breakdown, and upcoming exam list.
- **Dashboard Atoms:**
  - `client/src/components/dashboard/StatsCard.jsx` — Reusable metric cards with trend indicators.
  - `client/src/components/dashboard/RecentActivity.jsx` — Real-time event feed atom.
  - Inline SVG Bar & Line Charts for score distribution and score trajectory.
- **PDF Report Generator:**
  - `client/src/services/pdfService.js` — Client-side PDF generator using `jsPDF` and `html2canvas`.
  - `downloadStudentResultPDF`: Styled result cards with score summary, pass/fail badge, and per-question score breakdown table.
  - `downloadViolationAuditPDF`: Full violation audit report table with severity badges and proctor review status.
  - Action export buttons integrated into `MyResults.jsx`, `ExamReview.jsx`, and `ViolationLogs.jsx`.

---

## Task 10: Email Notifications, Polish & Deployment
**Status: NOT STARTED**

**Goal:** Automated event-driven emails, global error resilience, security hardening, and production readiness.

**Remaining to implement:**
- Event-Driven Email Notifications (`server/utils/emailService.js`):
  - Welcome email upon successful registration & password set
  - Exam published notification to enrolled students
  - Exam results released notification with score & review link
  - Proctor approval / rejection status email from admin
- UI Polish & Stability:
  - Global React Error Boundary (`client/src/components/common/ErrorBoundary.jsx`)
  - Full mobile/tablet layout responsiveness audit
  - Skeleton loaders and consistent empty states across all tables
- Security Hardening:
  - OTP brute-force protection (max 5 failed attempts before invalidate in `PendingRegistration`)
  - Authenticated user rate limiting
  - Production security headers audit
- Deployment Verification:
  - Client production build verification (`npm run build`)
  - Server production configuration validation

---

## Task Dependency Graph

```mermaid
graph LR
    T1["Task 1: Server Setup"] --> T2["Task 2: Auth + OTP"]
    T2 --> T3["Task 3: Layout & Dashboards"]
    T3 --> T4["Task 4: Exam Management"]
    T4 --> T5["Task 5: Exam Taking"]
    T5 --> T6["Task 6: AI Proctoring"]
    T5 --> T8["Task 8: Auto-Grading & AI Eval"]
    T6 --> T7["Task 7: Proctor Live Monitor"]
    T8 --> T9["Task 9: Analytics & PDF Reports"]
    T7 --> T10["Task 10: Polish & Deploy"]
    T9 --> T10
```

> [!IMPORTANT]
> **Tasks 6 & 8 can run in parallel** — both depend only on Task 5 being done.
> **Tasks 7 & 9 can run in parallel** — they feed into the final Task 10.
> Everything else is strictly sequential.

---

## Tech Stack Reference

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite, React Router v7, Axios, react-hot-toast |
| Styling | Vanilla CSS (design system in `index.css`) |
| Backend | Node.js + Express 5, Mongoose, JWT, bcryptjs |
| Database | MongoDB Atlas |
| Email | Nodemailer + Gmail SMTP (App Password) |
| Auth | JWT cookies + Google OAuth 2.0 |
| Proctoring | face-api.js, Page Visibility API, Socket.io |
| AI Grading | OpenAI GPT API |
| Deployment | Render (server) + Vercel (client) + MongoDB Atlas |
