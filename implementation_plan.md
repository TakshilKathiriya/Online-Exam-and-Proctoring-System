# Task 8: AI Evaluation for Descriptive Answers & Proctor Overrides

## Goal Description
Implement automated AI evaluation for descriptive questions when a student submits an exam. The AI engine compares the student's response against the instructor's `referenceAnswer`, determines marks obtained ($0$ to max marks), and generates a constructive written feedback rationale. Proctors and Admins can review the AI evaluation and override the awarded marks and remarks at any time, with automatic grade recalculation.

---

## User Review Required

> [!IMPORTANT]
> - **AI Provider Support**: The grading engine will support both **OpenAI** (`OPENAI_API_KEY`) and **Google Gemini** (`GEMINI_API_KEY`) in `server/.env`.
> - **Zero-Config Resilient Evaluator**: If an API key is not yet added in `.env` (or if an API quota is exhausted), the system will seamlessly use a built-in semantic keyword & concept-matching rubric evaluator. This ensures exams can always be submitted and graded immediately without errors.

---

## Proposed Changes

### Backend Infrastructure

#### [NEW] `server/utils/gradingEngine.js`
- Export `evaluateDescriptiveAnswer({ questionText, referenceAnswer, studentAnswer, maxMarks })`:
  1. Checks for empty/trivial responses (returns 0 marks with explanatory feedback).
  2. If `OPENAI_API_KEY` is present: calls OpenAI `gpt-4o-mini` with a structured prompt requesting JSON `{ score, feedback }`.
  3. If `GEMINI_API_KEY` is present: calls Google Gemini `gemini-1.5-flash` with structured JSON prompt.
  4. Fallback: semantic concept coverage evaluator that analyzes term overlap, completeness, and length against `referenceAnswer` to award proportionate marks and generate constructive commentary.

#### [MODIFY] `server/models/Submission.js`
- Update `answerSchema` to store:
  - `aiScore`: Number (marks awarded by AI)
  - `aiFeedback`: String (AI rationale and constructive feedback)
  - `evaluatedAt`: Date

#### [MODIFY] `server/controllers/submissionController.js`
- **`finaliseSubmission`**:
  - Auto-grade MCQs as before.
  - Iterate over all descriptive questions: call `evaluateDescriptiveAnswer` for each student answer.
  - Save `aiScore` and `aiFeedback` into `submission.answers`.
  - Calculate `totalScore` = `mcqScore` + `sum(descriptiveAiScores)`.
  - Update `percentage` and `gradeLetter`.
- **`overrideQuestionGrade`**:
  - Update recalculation logic: for questions without a manual override, use `aiScore` (instead of default 0) for descriptive questions.
- **[NEW] `reEvaluateSubmission`** (`POST /api/v1/submissions/:submissionId/re-evaluate`):
  - Allows proctor or admin to trigger a re-run of the AI grading engine on an existing submission.

#### [MODIFY] `server/routes/submissionRoutes.js`
- Mount `POST /submissions/:submissionId/re-evaluate` (proctor & admin only).

---

### Frontend UI Updates

#### [MODIFY] `client/src/services/submissionService.js`
- Add `reEvaluateSubmission: async (submissionId) => api.post('/submissions/' + submissionId + '/re-evaluate')`.

#### [MODIFY] `client/src/pages/proctor/ExamSubmissions.jsx` & `ExamSubmissions.css`
- Display **AI Evaluation** badge on descriptive questions:
  - AI awarded score: e.g. `AI Score: 4 / 5`
  - AI evaluation remarks: *"Student accurately explained Dijkstra's algorithm and time complexity. Missing priority queue optimization note."*
- If proctor enters an override: show that the grade is overridden by proctor with proctor's remarks.
- Add **Re-run AI Evaluation** button in the review drawer.

#### [MODIFY] `client/src/pages/student/ExamReview.jsx` & `ExamReview.css`
- Display the AI score badge on descriptive questions (`Score: X / Y`).
- Display an **AI Feedback block** containing the evaluator feedback so the student learns what they did well and what was missing.
- If proctor provided custom instructor feedback, display both AI and instructor remarks.

---

## Verification Plan

### Automated / Manual Verification
1. **AI Grading Pipeline Test**:
   - Start an exam containing descriptive questions as a student.
   - Submit the exam with answers (e.g., partial answers and thorough answers).
   - Check the DB / API response: verify that `aiScore` and `aiFeedback` are populated and added to `totalScore`.
2. **Proctor Review & Override Test**:
   - Open `/proctor/exams/:examId/submissions` as a proctor.
   - Click "Review & Grade".
   - Verify the AI score and AI feedback are visible on the descriptive questions.
   - Change marks (e.g. from 3.5 to 4.5) and add proctor feedback.
   - Save override: verify total score, percentage, and grade recalculate correctly.
3. **Student Review Test**:
   - Open `/student/submissions/:submissionId/review`.
   - Verify student sees their score, the reference answer, and the AI feedback.
