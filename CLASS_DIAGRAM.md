# Class Diagram — Online Exam & Proctoring System

Paste the mermaid code below into any Mermaid renderer (e.g., [mermaid.live](https://mermaid.live)) to generate the diagram.

```mermaid
classDiagram
    direction TB

    %% ──────────────────────────────────────
    %% CLASS DEFINITIONS
    %% ──────────────────────────────────────

    class User {
        +String name
        +String email
        -String password
        +String role
        +String avatar
        +String faceReference
        +Boolean isActive
        +Date lastLogin
        +Date createdAt
        +Date updatedAt
        +matchPassword(enteredPassword) Boolean
        +getSignedJwtToken() String
    }

    class Admin {
        +manageUsers()
        +manageAllExams()
        +viewGlobalAnalytics()
        +overrideAIScores()
        +downloadPDFReports()
    }

    class Proctor {
        +createExam()
        +manageQuestions()
        +publishExam()
        +monitorStudentsLive()
        +reviewViolations()
    }

    class Student {
        +viewAvailableExams()
        +takeExam()
        +submitExam()
        +viewResults()
        +viewExamReview()
    }

    class Exam {
        +String title
        +String description
        +String subject
        +String code
        +Number duration
        +Number totalMarks
        +Number passingMarks
        +Date startTime
        +Date endTime
        +String status
        +ProctoringRules proctoringRules
        +Date createdAt
        +Date updatedAt
        +autoGenerateCode()
    }

    class ProctoringRules {
        +Boolean faceDetection
        +Number tabSwitchLimit
        +Boolean fullScreenRequired
        +Boolean blockCopyPaste
        +Boolean disableDevTools
    }

    class Question {
        +String type
        +String questionText
        +String[] options
        +String correctAnswer
        +String referenceAnswer
        +Number marks
        +ObjectId exam
    }

    class Submission {
        +ObjectId student
        +ObjectId exam
        +Answer[] answers
        +Number totalScore
        +Number percentage
        +String gradeLetter
        +String status
        +Date startedAt
        +Date submittedAt
    }

    class Answer {
        +ObjectId question
        +String selectedOption
        +String textAnswer
        +Number score
        +String aiFeedback
    }

    class Violation {
        +ObjectId student
        +ObjectId exam
        +ObjectId submission
        +String type
        +String severity
        +String screenshotUrl
        +String description
        +Boolean reviewed
        +Date createdAt
    }

    class AuthController {
        +register(req, res)
        +login(req, res)
        +logout(req, res)
        +getMe(req, res)
        +updateProfile(req, res)
        +changePassword(req, res)
    }

    class ExamController {
        +getExams(req, res)
        +getExamById(req, res)
        +createExam(req, res)
        +updateExam(req, res)
        +deleteExam(req, res)
    }

    class SubmissionController {
        +startExam(req, res)
        +saveAnswer(req, res)
        +submitExam(req, res)
        +getSubmission(req, res)
        +getMySubmissions(req, res)
    }

    class ViolationController {
        +createViolation(req, res)
        +getViolations(req, res)
        +reviewViolation(req, res)
    }

    class AnalyticsController {
        +getDashboardStats(req, res)
        +getExamAnalytics(req, res)
        +getViolationTrends(req, res)
    }

    class AuthMiddleware {
        +protect(req, res, next)
        +authorize(roles) Function
    }

    class FaceDetectionService {
        +detectFaces(videoStream) FaceData[]
        +matchIdentity(faceData, reference) Boolean
        +countFaces(videoStream) Number
    }

    class TabSwitchDetector {
        +onVisibilityChange() void
        +onFullscreenExit() void
        +getViolationCount() Number
    }

    class SocketService {
        +emitViolationAlert(data) void
        +onStudentJoin(examId, studentId) void
        +broadcastStudentStatus(data) void
    }

    class GradingEngine {
        +autoGradeMCQ(submission) Number
        +evaluateDescriptive(question, answer) AIResult
        +calculateFinalScore(submission) GradeResult
    }

    class PDFGenerator {
        +generateViolationReport(exam) PDF
        +generateResultReport(submission) PDF
    }

    class EmailService {
        +sendWelcomeEmail(user) void
        +sendExamPublished(students, exam) void
        +sendResultAvailable(student, submission) void
    }

    %% ──────────────────────────────────────
    %% INHERITANCE (──▷ solid arrow)
    %% User is the base; Admin, Proctor, Student are role specializations
    %% ──────────────────────────────────────

    User <|-- Admin : inherits
    User <|-- Proctor : inherits
    User <|-- Student : inherits

    %% ──────────────────────────────────────
    %% COMPOSITION (◆── filled diamond)
    %% Exam owns ProctoringRules (embedded subdocument, destroyed with Exam)
    %% Submission owns Answer[] (embedded subdocument, destroyed with Submission)
    %% ──────────────────────────────────────

    Exam *-- "1" ProctoringRules : contains
    Submission *-- "1..*" Answer : contains

    %% ──────────────────────────────────────
    %% AGGREGATION (◇── hollow diamond)
    %% Exam aggregates Questions (can exist independently)
    %% ──────────────────────────────────────

    Exam o-- "0..*" Question : has

    %% ──────────────────────────────────────
    %% ASSOCIATIONS (── with roles and multiplicity)
    %% ──────────────────────────────────────

    Proctor "1" --> "0..*" Exam : creates
    Student "1" --> "0..*" Submission : submits
    Exam "1" --> "0..*" Submission : receives
    Student "1" --> "0..*" Violation : triggers
    Exam "1" --> "0..*" Violation : monitors
    Submission "1" --> "0..*" Violation : linked to

    %% ──────────────────────────────────────
    %% CONTROLLER ─── MODEL ASSOCIATIONS
    %% ──────────────────────────────────────

    AuthController --> User : manages
    ExamController --> Exam : manages
    ExamController --> Question : manages
    SubmissionController --> Submission : manages
    ViolationController --> Violation : manages
    AnalyticsController --> Submission : aggregates
    AnalyticsController --> Violation : aggregates

    %% ──────────────────────────────────────
    %% SERVICE ASSOCIATIONS
    %% ──────────────────────────────────────

    AuthMiddleware --> User : authenticates
    FaceDetectionService --> Violation : detects
    TabSwitchDetector --> Violation : detects
    SocketService --> Violation : broadcasts
    GradingEngine --> Submission : grades
    GradingEngine --> Question : evaluates against
    PDFGenerator --> Submission : generates from
    PDFGenerator --> Violation : generates from
    EmailService --> User : notifies
```

---

## UML Symbol Legend (as per your reference JPEG)

| Symbol | Mermaid Syntax | Meaning | Used For |
|:---|:---|:---|:---|
| `+` | `+attribute` | **Public** visibility | Accessible from anywhere |
| `~` | `~attribute` | **Package/Internal** visibility | Accessible within class and subclasses |
| `-` | `-attribute` | **Private** visibility | Internal only (e.g., password) |
| `◆──` (filled diamond) | `A *-- B` | **Composition** | ProctoringRules inside Exam, Answers inside Submission |
| `◇──` (hollow diamond) | `A o-- B` | **Aggregation** | Exam has Questions (Questions can exist independently) |
| `──▷` (solid arrow) | `A <\|-- B` | **Inheritance** | Admin, Proctor, Student extend User |
| `──>` (line with arrow) | `A --> B` | **Association** | Proctor creates Exam, Student submits Submission |
| `1`, `0..*`, `1..*` | `"1"`, `"0..*"` | **Multiplicity** | One Proctor creates many Exams |
