# State Diagrams — Online Exam & Proctoring System

Paste each mermaid code block below into any Mermaid renderer (e.g., [mermaid.live](https://mermaid.live)) to generate the diagrams.

---

## UML Symbol Legend (as per your reference)

| Symbol | Mermaid Syntax | Meaning |
|:---|:---|:---|
| ● (filled circle) | `[*]` | **Start symbol** — initial state |
| Rounded rectangle | `StateName` | **State symbol** — a named state |
| ⊙ (bull's eye) | `[*]` (as target) | **End symbol** — final state |
| `-->` | `-->` | **Transition** — state change triggered by an event/action |

---

## 1. User Authentication State Diagram

```mermaid
stateDiagram-v2
    direction TB

    [*] --> Guest : User opens application

    Guest --> Registering : Clicks Register
    Guest --> LoggingIn : Clicks Login
    Guest --> GoogleAuthenticating : Clicks Continue with Google

    Registering --> Registered : Valid form submitted
    Registering --> Guest : Validation error / Cancel

    LoggingIn --> Authenticated : Credentials valid (JWT issued)
    LoggingIn --> Guest : Invalid credentials

    GoogleAuthenticating --> Authenticated : Google token verified & domain valid
    GoogleAuthenticating --> Guest : Invalid token / domain rejected

    Registered --> LoggingIn : Redirect to login page

    Authenticated --> RoleRouting : JWT decoded, role extracted

    RoleRouting --> AdminDashboard : role == admin
    RoleRouting --> ProctorDashboard : role == proctor
    RoleRouting --> StudentDashboard : role == student

    AdminDashboard --> Guest : Logout (JWT cleared)
    ProctorDashboard --> Guest : Logout (JWT cleared)
    StudentDashboard --> Guest : Logout (JWT cleared)

    Authenticated --> ProfileUpdating : User edits profile
    ProfileUpdating --> Authenticated : Profile saved
    Authenticated --> PasswordChanging : User changes password
    PasswordChanging --> Authenticated : Password updated
    PasswordChanging --> Authenticated : Change failed (stays authenticated)

    AdminDashboard --> [*] : Session ends
    ProctorDashboard --> [*] : Session ends
    StudentDashboard --> [*] : Session ends
```

---

## 2. Exam Lifecycle State Diagram (Proctor / Admin perspective)

```mermaid
stateDiagram-v2
    direction TB

    [*] --> Draft : Proctor creates new exam

    Draft --> Draft : Edit title, description, duration, marks
    Draft --> QuestionsAdded : Proctor adds questions

    QuestionsAdded --> QuestionsAdded : Add / Edit / Delete questions
    QuestionsAdded --> ProctoringConfigured : Set proctoring rules

    ProctoringConfigured --> ProctoringConfigured : Toggle face detection, tab-switch limit, fullscreen, etc.
    ProctoringConfigured --> Scheduled : Set start & end time, publish exam

    Scheduled --> Active : Current time >= startTime
    Scheduled --> Draft : Proctor unpublishes / edits exam

    Active --> Active : Students taking exam, proctoring active
    Active --> Completed : Current time >= endTime OR all students submitted

    Completed --> GradingInProgress : Auto-grade MCQs + AI evaluate descriptive

    GradingInProgress --> ResultsPublished : All answers graded, scores calculated

    ResultsPublished --> ResultsPublished : Students view results & exam review
    ResultsPublished --> Archived : Admin archives exam

    Archived --> [*] : Exam lifecycle ends

    state Draft {
        [*] --> EditingDetails
        EditingDetails --> DetailsSaved : Save details
        DetailsSaved --> [*]
    }
```

---

## 3. Student Exam Session State Diagram

```mermaid
stateDiagram-v2
    direction TB

    [*] --> BrowsingExams : Student logs in

    BrowsingExams --> ExamSelected : Student selects available exam

    ExamSelected --> IdentityVerification : Clicks "Start Exam"

    IdentityVerification --> FaceCapture : Webcam access granted
    IdentityVerification --> ExamSelected : Webcam access denied

    FaceCapture --> FaceMatched : Face matches reference image
    FaceCapture --> IdentityFailed : Face does not match
    IdentityFailed --> ExamSelected : Retry or contact proctor

    FaceMatched --> FullScreenEntry : Identity confirmed

    FullScreenEntry --> ExamInProgress : Fullscreen activated, timer starts
    FullScreenEntry --> FaceMatched : Fullscreen denied (retry prompt)

    ExamInProgress --> AnsweringQuestion : Navigate to question
    AnsweringQuestion --> AnsweringQuestion : Select option / Type answer
    AnsweringQuestion --> AnswerSaved : Auto-save or manual save
    AnswerSaved --> AnsweringQuestion : Navigate to next question

    AnsweringQuestion --> ExamInProgress : Previous / Next question

    ExamInProgress --> SubmissionConfirmation : Clicks "Submit Exam"
    ExamInProgress --> AutoSubmitted : Timer expires

    SubmissionConfirmation --> Submitted : Confirms submission
    SubmissionConfirmation --> ExamInProgress : Cancels, returns to exam

    AutoSubmitted --> Submitted : System auto-submits all answers

    Submitted --> AwaitingResults : Grading in progress

    AwaitingResults --> ViewingResults : Results published

    ViewingResults --> ExamReview : Student reviews answers & AI feedback
    ExamReview --> [*] : Student exits review

    ViewingResults --> [*] : Session complete
```

---

## 4. Submission State Diagram

```mermaid
stateDiagram-v2
    direction TB

    [*] --> NotStarted : Exam assigned to student

    NotStarted --> InProgress : Student starts exam (startedAt recorded)

    InProgress --> InProgress : Save answer (answer added/updated in answers[])
    InProgress --> Submitted : Student manually submits OR timer expires

    Submitted --> Grading : Auto-grading MCQs triggered

    Grading --> AIEvaluation : MCQs graded, descriptive questions sent to AI

    AIEvaluation --> Scored : AI evaluation complete, scores + feedback assigned

    Scored --> GradeCalculated : totalScore, percentage, gradeLetter computed

    GradeCalculated --> [*] : Submission finalized, results available
```

---

## 5. Violation Detection State Diagram

```mermaid
stateDiagram-v2
    direction TB

    [*] --> Monitoring : Exam session active, proctoring enabled

    Monitoring --> TabSwitchDetected : Student switches tab / alt-tabs
    Monitoring --> FaceAnomaly : No face / multiple faces detected
    Monitoring --> FullscreenExit : Student exits fullscreen
    Monitoring --> CopyPasteAttempt : Ctrl+C / Ctrl+V blocked & logged

    TabSwitchDetected --> ViolationLogged : Create violation (type=tab_switch)
    FaceAnomaly --> ViolationLogged : Create violation (type=face_anomaly)
    FullscreenExit --> ViolationLogged : Create violation (type=fullscreen_exit)
    CopyPasteAttempt --> ViolationLogged : Create violation (type=copy_paste)

    ViolationLogged --> AlertSent : Socket.io emits real-time alert to proctor
    AlertSent --> ScreenshotCaptured : Screenshot taken & uploaded to Cloudinary

    ScreenshotCaptured --> Monitoring : Continue monitoring (violation count incremented)

    ScreenshotCaptured --> ThresholdCheck : Check violation count vs limit

    ThresholdCheck --> Monitoring : Under limit, continue exam
    ThresholdCheck --> AutoTerminated : Limit exceeded, exam auto-submitted

    AutoTerminated --> [*] : Student forcefully removed from exam

    state ViolationReview {
        [*] --> Unreviewed
        Unreviewed --> UnderReview : Proctor opens violation
        UnderReview --> Reviewed : Proctor marks as reviewed
        Reviewed --> [*]
    }
```

---

## 6. Proctoring Monitor State Diagram (Proctor perspective)

```mermaid
stateDiagram-v2
    direction TB

    [*] --> Idle : Proctor logged in

    Idle --> ExamSelected : Proctor selects active exam to monitor

    ExamSelected --> LiveDashboard : Opens live monitoring dashboard

    LiveDashboard --> MonitoringStudents : Student feeds & status displayed

    MonitoringStudents --> MonitoringStudents : Live video feeds streaming via WebRTC

    MonitoringStudents --> AlertReceived : Socket.io violation alert received

    AlertReceived --> ReviewingViolation : Proctor clicks on alert

    ReviewingViolation --> ViolationDismissed : Proctor marks as false positive (reviewed=true)
    ReviewingViolation --> ViolationConfirmed : Proctor confirms violation

    ViolationDismissed --> MonitoringStudents : Return to monitoring
    ViolationConfirmed --> ActionTaken : Override score / flag student

    ActionTaken --> MonitoringStudents : Return to monitoring

    MonitoringStudents --> ExamEnded : Exam time expires / all students submit

    ExamEnded --> GeneratingReport : Auto-generate PDF violation report

    GeneratingReport --> ReportReady : PDF generated & downloadable

    ReportReady --> [*] : Proctor exits monitoring session
```

---

## Summary of State Diagrams

| # | Diagram | Key Entity | States Covered |
|:--|:---|:---|:---|
| 1 | User Authentication | `User` | Guest → Registering → Authenticated → Role Dashboards → Logout |
| 2 | Exam Lifecycle | `Exam` | Draft → Questions Added → Scheduled → Active → Completed → Results Published → Archived |
| 3 | Student Exam Session | `Student` + `Exam` | Browsing → Identity Verification → In Progress → Submitted → Results |
| 4 | Submission | `Submission` | Not Started → In Progress → Submitted → Grading → AI Evaluation → Grade Calculated |
| 5 | Violation Detection | `Violation` | Monitoring → Detection → Logged → Alert → Screenshot → Threshold Check |
| 6 | Proctoring Monitor | `Proctor` | Idle → Live Dashboard → Monitoring → Alert Review → Report Generation |
