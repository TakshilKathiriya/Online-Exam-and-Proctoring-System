# 🏗️ Online Exam & Proctoring System — Build Plan

> **10 sequential tasks.** Each task builds on the previous one. Follow the order strictly.
> ✅ = Completed | 🔄 = In Progress | ⬜ = Not Started

---

## ✅ Task 1: Backend Foundation & Server Setup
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

**Done when:** `GET /api/v1/health` returns `{ success: true }` ✅

---

## ✅ Task 2: Authentication System (Backend + Frontend)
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

**Done when:** ✅ Full registration → OTP email → verify → set password → login → JWT session. Google OAuth working. Admin seeded on startup.

---

## ✅ Task 3: Layout & Dashboard Shells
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

**Done when:** ✅ After login, each role sees their dashboard with working sidebar navigation, polished dark UI, and all shared pages working.

---

## ✅ Task 4: Exam Management (Proctor Creates Exams)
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

## ⬜ Task 5: Exam Taking Flow (Student — NPTEL-Style Interface)
**Status: NOT STARTED**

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
  - Monitoring status badge (🟢 Monitored)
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

- `client/src/components/exam/InstructionsPanel.jsx` — collapsible panel shown before exam starts / accessible via ℹ️ button:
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

## ⬜ Task 6: AI Proctoring (Face Detection + Behaviour Monitoring)
**Status: NOT STARTED**

**Goal:** During exams, webcam monitors student. Violations (no face, multiple faces, tab switch, fullscreen exit) are detected, logged, and trigger warnings/auto-submit.

**Backend files:**
- `server/models/Violation.js` — NEW: studentId, examId, submissionId, type (`no_face`/`multiple_faces`/`tab_switch`/`fullscreen_exit`/`copy_paste`), severity, screenshotUrl (base64 or URL), description, reviewed, createdAt
- `server/controllers/violationController.js` — NEW: createViolation, getViolationsByExam, getViolationsByStudent, reviewViolation (mark as reviewed)
- `server/routes/violationRoutes.js` — NEW: violation CRUD routes
- Socket.io integration in `server/server.js` — Real-time violation broadcasting to proctors

**Frontend files:**
- `client/src/services/violationService.js` — createViolation, getViolations
- `client/src/context/SocketContext.jsx` — Socket.io connection (join exam room, listen for events)
- `client/src/hooks/useSocket.js` — Consume SocketContext
- `client/src/hooks/useFaceDetection.js` — `face-api.js` integration: detect face count, match against registered photo
- `client/src/hooks/useTabSwitch.js` — Page Visibility API + fullscreen exit + copy-paste detection
- `client/src/components/proctor/WebcamMonitor.jsx` — Webcam stream with face bounding box overlay
- `client/src/components/proctor/FaceDetector.jsx` — Detection loop logic
- `client/src/components/proctor/TabSwitchDetector.jsx` — Behaviour monitoring
- `client/src/components/proctor/ViolationAlert.jsx` — Warning overlay shown to student on violation
- Integrate into `TakeExam.jsx` — Mount all detectors, handle auto-submit on max violations

**Dependencies:** `face-api.js`, `socket.io-client` (client), `socket.io` (server)

**Done when:** During exam: webcam is active, violations are detected and saved to DB with screenshots, student sees warnings, auto-submit triggers at violation limit (configurable per exam).

---

## ⬜ Task 7: Proctor Live Monitoring Dashboard
**Status: NOT STARTED**

**Goal:** Proctors see all active students in real-time. Violations appear instantly via Socket.io.

**Frontend files:**
- `client/src/pages/proctor/ProctorDashboard.jsx` — Update: list of assigned/active exams to monitor
- `client/src/pages/proctor/MonitorExam.jsx` — Live monitoring: student grid with webcam thumbnails, status indicators (active/submitted/flagged), real-time violation feed
- `client/src/pages/proctor/ViolationLogs.jsx` — Full violation log for an exam: filters by type/severity, review action, screenshot viewer

**Backend updates:**
- Add Socket.io rooms per exam: students join on exam start, proctors join on monitor page open
- `violationController.js` — `reviewViolation`: mark violation as reviewed, add proctor notes
- Analytics endpoint for per-exam student status summary

**Done when:** Proctor sees a live dashboard with all students taking an exam. New violations pop in real-time. Proctor can click a violation to view the screenshot and mark it as reviewed.

---

## ⬜ Task 8: Auto-Grading & AI Evaluation
**Status: NOT STARTED**

**Goal:** MCQs graded instantly on submit. Descriptive answers evaluated by AI (OpenAI) with scores + written feedback.

**Backend files:**
- Update `server/controllers/submissionController.js`:
  - `submitExam()` triggers grading pipeline immediately
  - MCQ grading: compare `selectedOption` to `correctAnswer` → award marks
  - Descriptive grading: call OpenAI GPT with question, referenceAnswer, studentAnswer → get score (0–marks) + feedback string
  - Calculate: totalScore, percentage, gradeLetter (A/B/C/D/F), pass/fail
- Add `server/utils/gradingEngine.js` — grading logic, isolated for testability
- Add `OPENAI_API_KEY` to `.env`

**Frontend files:**
- `client/src/services/submissionService.js` — Add getSubmissionResult, getExamResults
- `client/src/pages/student/MyResults.jsx` — Student's exam history: score cards, pass/fail badges, date
- `client/src/pages/student/ExamReview.jsx` — Per-question review: what they answered, correct answer, AI feedback, marks obtained
- `client/src/pages/admin/ExamResults.jsx` — All submissions for an exam: table with score, grade, violations; admin can override AI score per question

**Done when:** After submission: MCQs show immediate correct/wrong. Descriptive answers have AI scores + feedback (within seconds). Students can review their exam. Admin can override scores.

---

## ⬜ Task 9: Analytics Dashboard & PDF Reports
**Status: NOT STARTED**

**Goal:** Rich analytics for admin and students. Downloadable PDF reports.

**Backend files:**
- `server/controllers/analyticsController.js` — NEW:
  - `getAdminStats` — total students, exams, active submissions, avg pass rate, violation counts
  - `getExamAnalytics` — per-exam: score distribution histogram, pass/fail ratio, avg time, violation breakdown
  - `getStudentStats` — per-student: exams taken, avg score, improvement trend
- `server/routes/analyticsRoutes.js` — NEW: `/analytics` routes (admin only)
- `server/utils/pdfGenerator.js` — NEW: PDF generation using `pdfkit` or `puppeteer`:
  - Result report: student info + per-question breakdown + AI feedback
  - Violation report: exam info + all violations with screenshots + proctor notes

**Frontend files:**
- `client/src/services/analyticsService.js` — Analytics and PDF download API calls
- `client/src/components/dashboard/StatsCard.jsx` — Metric tile (number + label + trend icon)
- `client/src/components/dashboard/Chart.jsx` — Chart.js wrappers (bar, pie, line)
- `client/src/components/dashboard/RecentActivity.jsx` — Recent submissions/violations feed
- Update `client/src/pages/admin/AdminDashboard.jsx` — Full analytics: stat grid, score charts, violation trends, recent activity
- Update `client/src/pages/student/StudentDashboard.jsx` — Student metrics: exams taken, avg score, upcoming exams, progress graph

**Done when:** Admin sees full system analytics with charts. Student sees their progress. PDF download works for results and violation reports.

---

## ⬜ Task 10: Email Notifications, Polish & Deployment
**Status: NOT STARTED**

**Goal:** Email notifications on key events. Full UI polish. Security hardening. Production deployment.

**Email triggers to add:**
- Registration complete (welcome email)
- Exam published → notify enrolled students
- Submission graded → result available notification
- Proctor approved/rejected by admin

**Polish checklist:**
- Responsive layout audit: all pages on mobile/tablet
- Loading states on every async action
- Empty states (no exams, no submissions, etc.)
- Error boundaries and fallback UI
- Form validation feedback improvements

**Security hardening:**
- Move admin password print out of logs (currently prints to console on startup)
- Add OTP brute-force protection (attempt counter on `PendingRegistration`)
- Rate limit per-user not just per-IP (JWT-aware limiting)
- Input sanitization (`express-mongo-sanitize`, `xss-clean`)
- HTTPS enforcement + `Strict-Transport-Security` header

**Deployment:**
- Backend → Render / Railway (set all `.env` vars as platform secrets)
- Frontend → Vercel / Netlify (set `VITE_API_URL`)
- MongoDB → already on Atlas ✅

**Done when:** Emails send on key events. App is fully responsive and polished. All security hardening applied. Live URL accessible online.

---

## 📊 Task Dependency Graph

```mermaid
graph LR
    T1["✅ Task 1: Server Setup"] --> T2["✅ Task 2: Auth + OTP"]
    T2 --> T3["✅ Task 3: Layout & Dashboards"]
    T3 --> T4["⬜ Task 4: Exam Management"]
    T4 --> T5["⬜ Task 5: Exam Taking"]
    T5 --> T6["⬜ Task 6: AI Proctoring"]
    T5 --> T8["⬜ Task 8: Auto-Grading & AI Eval"]
    T6 --> T7["⬜ Task 7: Proctor Live Monitor"]
    T8 --> T9["⬜ Task 9: Analytics & PDF Reports"]
    T7 --> T10["⬜ Task 10: Polish & Deploy"]
    T9 --> T10
```

> [!IMPORTANT]
> **Tasks 6 & 8 can run in parallel** — both depend only on Task 5 being done.
> **Tasks 7 & 9 can run in parallel** — they feed into the final Task 10.
> Everything else is strictly sequential.

---

## 📦 Tech Stack Reference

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
