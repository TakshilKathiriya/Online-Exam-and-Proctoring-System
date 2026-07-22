# 🏗️ Online Exam & Proctoring System — Build Plan

> 10 sequential tasks. Each task builds on the previous one. Complete them in order.

---

## Task 1: Backend Foundation & Server Setup
**Goal:** Get the Express server running with MongoDB connected.

**Files to work on:**
- `server/server.js` — Express app, middleware setup (cors, helmet, morgan, cookie-parser)
- `server/config/db.js` — MongoDB connection using Mongoose
- `server/.env.example` — Environment variables template
- `server/.gitignore` — Ignore node_modules, .env
- `server/utils/apiResponse.js` — Standardized `sendSuccess()`, `sendError()`, `sendPaginated()` helpers
- `server/utils/asyncHandler.js` — Async wrapper to avoid try/catch in controllers
- `server/utils/constants.js` — App-wide constants (roles, statuses, violation types, grades)
- `server/middleware/errorHandler.js` — Global error handler (Mongoose errors, JWT errors, etc.)
- `server/middleware/rateLimiter.js` — Rate limiting (global, auth, API)

**Done when:** `npm run dev` starts the server, connects to MongoDB, and `GET /api/v1/health` returns `{ success: true }`.

---

## Task 2: Authentication System (Backend + Frontend)
**Goal:** Users can register, login, logout with JWT. Role-based route protection works.

**Backend files:**
- `server/models/User.js` — User schema (name, email, password, role, avatar, faceReference)
- `server/controllers/authController.js` — register, login, logout, getMe, updateProfile, changePassword
- `server/controllers/userController.js` — Admin CRUD: getUsers, getUser, updateUser, deleteUser
- `server/routes/authRoutes.js` — Auth routes (public + protected)
- `server/routes/userRoutes.js` — User management routes (admin only)
- `server/middleware/auth.js` — `protect` (JWT verification) + `authorize` (role check)
- `server/middleware/validate.js` — Input validation using express-validator

**Frontend files:**
- `client/src/services/api.js` — Axios instance with base URL and interceptors
- `client/src/services/authService.js` — login, register, logout, getMe API calls
- `client/src/context/AuthContext.jsx` — Auth state, login/logout functions, user data
- `client/src/hooks/useAuth.js` — Hook to consume AuthContext
- `client/src/components/auth/LoginForm.jsx` — Login form UI
- `client/src/components/auth/RegisterForm.jsx` — Register form UI
- `client/src/components/auth/ProtectedRoute.jsx` — Route guard (redirect if not logged in / wrong role)
- `client/src/pages/auth/LoginPage.jsx` — Login page
- `client/src/pages/auth/RegisterPage.jsx` — Register page
- `client/src/App.jsx` — React Router setup with protected routes
- `client/src/utils/constants.js` — Frontend constants (roles, API URL)
- `client/src/utils/validators.js` — Form validation helpers

**Done when:** Users can register with a role (student/proctor/admin), login, and get redirected to their respective dashboard route. Logout clears the session.

---

## Task 3: Layout & Dashboard Shells
**Goal:** Role-based dashboards with navigation. Each role sees different UI.

**Files to work on:**
- `client/src/components/layout/Navbar.jsx` — Top navigation bar (logo, user menu, logout)
- `client/src/components/layout/Sidebar.jsx` — Side navigation (different links per role)
- `client/src/components/layout/Footer.jsx` — Footer
- `client/src/components/layout/DashboardLayout.jsx` — Wrapper: Sidebar + Navbar + content area
- `client/src/components/common/Button.jsx` — Reusable button component
- `client/src/components/common/Input.jsx` — Reusable input component
- `client/src/components/common/Modal.jsx` — Reusable modal component
- `client/src/components/common/Loader.jsx` — Loading spinner
- `client/src/components/common/Card.jsx` — Reusable card component
- `client/src/components/common/Alert.jsx` — Toast/alert notifications
- `client/src/pages/admin/AdminDashboard.jsx` — Admin dashboard shell
- `client/src/pages/student/StudentDashboard.jsx` — Student dashboard shell
- `client/src/pages/proctor/ProctorDashboard.jsx` — Proctor dashboard shell
- `client/src/pages/shared/NotFound.jsx` — 404 page
- `client/src/pages/shared/Unauthorized.jsx` — 403 page
- `client/src/index.css` — Global styles, design system, variables

**Done when:** After login, each role sees their dashboard with working sidebar navigation, navbar with user info, and a polished UI. 404 and 403 pages work.

---

## Task 4: Exam Management (Admin CRUD)
**Goal:** Admins can create, edit, delete, and publish exams with questions.

**Backend files:**
- `server/models/Exam.js` — Exam schema (title, subject, duration, totalMarks, scheduledAt, settings, status)
- `server/models/Question.js` — Question schema (type: mcq/descriptive, options, referenceAnswer, marks)
- `server/controllers/examController.js` — createExam, getExams, getExam, updateExam, deleteExam, publishExam
- `server/controllers/questionController.js` — addQuestion, getQuestions, updateQuestion, deleteQuestion
- `server/routes/examRoutes.js` — Exam routes
- `server/routes/questionRoutes.js` — Question routes (nested under exams)

**Frontend files:**
- `client/src/services/examService.js` — Exam API calls
- `client/src/pages/admin/ManageExams.jsx` — List all exams with status, search, filters
- `client/src/pages/admin/CreateExam.jsx` — Multi-step form: exam details → add questions → review → publish
- `client/src/components/exam/ExamForm.jsx` — Exam detail form (title, subject, duration, settings)
- `client/src/components/exam/QuestionForm.jsx` — Add MCQ or descriptive question form
- `client/src/components/exam/ExamCard.jsx` — Exam card for listing

**Done when:** Admin can create an exam, add MCQ + descriptive questions (with reference answers), save as draft, and publish. Exam list shows all exams with status badges.

---

## Task 5: Exam Taking Flow (Student)
**Goal:** Students can browse exams, start an exam, answer questions, and submit.

**Backend files:**
- `server/models/Submission.js` — Submission schema (student, exam, answers, scores, timing, status)
- `server/controllers/submissionController.js` — startExam, saveAnswer, submitExam, getSubmission, getMySubmissions
- `server/routes/submissionRoutes.js` — Submission routes

**Frontend files:**
- `client/src/services/submissionService.js` — Submission API calls
- `client/src/context/ExamContext.jsx` — Active exam state (current question, answers, time left)
- `client/src/pages/student/AvailableExams.jsx` — List of published exams student can take
- `client/src/pages/student/TakeExam.jsx` — Full exam-taking interface
- `client/src/components/exam/ExamTimer.jsx` — Countdown timer with auto-submit
- `client/src/components/exam/QuestionDisplay.jsx` — Render MCQ or descriptive question
- `client/src/hooks/useTimer.js` — Timer hook with countdown logic
- `client/src/utils/helpers.js` — Time formatting, shuffle array, etc.

**Done when:** Student sees available exams, clicks "Start", gets a timer + question navigation panel, can answer MCQ (select option) and descriptive (text area), auto-saves answers, and can submit. Auto-submits on timer expiry.

---

## Task 6: AI Proctoring (Face Detection + Tab Switch)
**Goal:** During exams, webcam monitors the student. Violations are detected and logged.

**Backend files:**
- `server/models/Violation.js` — Violation schema (type, screenshot, severity, reviewed)
- `server/controllers/violationController.js` — createViolation, getViolations, reviewViolation
- `server/routes/violationRoutes.js` — Violation routes
- `server/config/socket.js` — Socket.io setup for real-time violation alerts
- `server/config/cloudinary.js` — Screenshot upload to Cloudinary

**Frontend files:**
- `client/src/services/violationService.js` — Violation API calls
- `client/src/context/SocketContext.jsx` — Socket.io connection management
- `client/src/hooks/useSocket.js` — Hook to consume SocketContext
- `client/src/hooks/useFaceDetection.js` — face-api.js integration (detect face count, match identity)
- `client/src/hooks/useTabSwitch.js` — Page Visibility API + fullscreen detection
- `client/src/components/proctor/WebcamMonitor.jsx` — Webcam stream display with face overlay
- `client/src/components/proctor/FaceDetector.jsx` — Face detection logic component
- `client/src/components/proctor/TabSwitchDetector.jsx` — Tab switch/fullscreen exit detector
- `client/src/components/proctor/ViolationAlert.jsx` — Warning banner shown to student on violation

**Done when:** During exam: webcam is active, face-api.js detects no-face/multiple-faces, tab switches are caught, violations are saved to DB with screenshots, student sees warnings, and auto-submit triggers if max violations exceeded.

---

## Task 7: Proctor Live Monitoring Dashboard
**Goal:** Proctors see real-time student activity and violations during an active exam.

**Files to work on:**
- `client/src/pages/proctor/ProctorDashboard.jsx` — List of assigned exams to monitor
- `client/src/pages/proctor/MonitorExam.jsx` — Live monitoring view: student grid with status indicators, real-time violation feed
- `client/src/pages/proctor/ViolationLogs.jsx` — All violation logs for an exam with filters, review actions

**Done when:** Proctor sees a live dashboard with all students taking an exam. New violations appear in real-time via Socket.io. Proctor can review and flag violations.

---

## Task 8: Auto-Grading (MCQ) & AI Evaluation (Descriptive)
**Goal:** MCQs are graded instantly. Descriptive answers are evaluated by AI for relevance, accuracy, and completeness.

**Backend files:**
- Update `server/controllers/submissionController.js` — MCQ auto-grading logic (compare selected option to correct answer)
- Create AI evaluation logic — Call OpenAI API with question + reference answer + student answer → get score + feedback
- Grade calculation — total score, percentage, grade letter, pass/fail

**Frontend files:**
- `client/src/pages/student/MyResults.jsx` — Student's exam results with score breakdown
- `client/src/pages/student/ExamReview.jsx` — Detailed per-question review (what they answered, correct answer, AI feedback)
- `client/src/pages/admin/ExamResults.jsx` — Admin view of all submissions for an exam, with option to override AI scores

**Done when:** After submission: MCQs are graded instantly, descriptive answers get AI scores + written feedback, students see their results with per-question breakdown, admins can override AI scores.

---

## Task 9: Analytics Dashboard & PDF Reports
**Goal:** Rich analytics for admins. Downloadable PDF reports.

**Backend files:**
- `server/controllers/analyticsController.js` — Dashboard stats (total exams, students, avg scores, violation trends, per-exam analytics)
- `server/routes/analyticsRoutes.js` — Analytics routes
- `server/utils/pdfGenerator.js` — Generate PDF violation reports and result reports using jsPDF

**Frontend files:**
- `client/src/services/analyticsService.js` — Analytics API calls
- `client/src/components/dashboard/StatsCard.jsx` — Stat card (icon + number + label)
- `client/src/components/dashboard/Chart.jsx` — Chart.js wrapper (bar, pie, line charts)
- `client/src/components/dashboard/RecentActivity.jsx` — Recent exams, submissions, violations feed
- Update `client/src/pages/admin/AdminDashboard.jsx` — Full analytics: charts, stats, recent activity
- Update `client/src/pages/student/StudentDashboard.jsx` — Student stats: exams taken, avg score, upcoming exams

**Done when:** Admin dashboard shows: total students, exams, avg scores, pass/fail charts, violation trends. PDF reports can be downloaded. Student dashboard shows their exam history and performance.

---

## Task 10: Email Notifications, Polish & Deployment
**Goal:** Email notifications, final UI polish, security hardening, and deployment.

**Files to work on:**
- `server/config/email.js` — Nodemailer transporter + sendEmail helper
- Add email triggers: registration welcome, exam published notification, result available notification
- Security: helmet headers, CORS lockdown, input sanitization, environment-specific configs
- Responsive design audit across all pages
- Loading states, error states, empty states across all pages
- Performance: lazy loading routes, optimized images
- Deploy: backend to Render/Railway, frontend to Vercel/Netlify, MongoDB Atlas

**Done when:** Emails are sent on key events. All pages are responsive and polished. App is deployed and accessible online.

---

## 📊 Dependency Graph

```mermaid
graph LR
    T1[Task 1: Server Setup] --> T2[Task 2: Auth System]
    T2 --> T3[Task 3: Layout & Dashboards]
    T3 --> T4[Task 4: Exam Management]
    T4 --> T5[Task 5: Exam Taking]
    T5 --> T6[Task 6: AI Proctoring]
    T5 --> T8[Task 8: Grading & AI Eval]
    T6 --> T7[Task 7: Proctor Dashboard]
    T8 --> T9[Task 9: Analytics & Reports]
    T7 --> T10[Task 10: Polish & Deploy]
    T9 --> T10
```

> [!IMPORTANT]
> **Follow the sequence strictly.** Tasks 6 & 8 can be done in parallel (both depend on Task 5), but everything else is sequential. Tasks 7 and 9 feed into the final Task 10.
