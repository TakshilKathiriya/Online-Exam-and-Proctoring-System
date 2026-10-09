/**
 * App-wide constants for the Online Exam & Proctoring System
 */

const ROLES = {
  ADMIN: 'admin',
  STUDENT: 'student',
  PROCTOR: 'proctor',
};

const EXAM_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ACTIVE: 'active',
  COMPLETED: 'completed',
  ARCHIVED: 'archived',
};

const QUESTION_TYPES = {
  MCQ: 'mcq',
  MSQ: 'msq',   // Multiple-select MCQ (multi-correct answers)
  DESCRIPTIVE: 'descriptive',
};

const SUBMISSION_STATUS = {
  IN_PROGRESS: 'in_progress',
  SUBMITTED: 'submitted',
  GRADED: 'graded',
  REVIEWED: 'reviewed',
};

const VIOLATION_TYPES = {
  NO_FACE: 'no_face',
  MULTIPLE_FACES: 'multiple_faces',
  FACE_MISMATCH: 'face_mismatch',
  TAB_SWITCH: 'tab_switch',
  FULLSCREEN_EXIT: 'fullscreen_exit',
  COPY_PASTE: 'copy_paste',
  BROWSER_DEVTOOLS: 'browser_devtools',
};

const VIOLATION_SEVERITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
};

const GRADE_LETTERS = {
  A_PLUS: 'A+',
  A: 'A',
  B_PLUS: 'B+',
  B: 'B',
  C_PLUS: 'C+',
  C: 'C',
  D: 'D',
  F: 'F',
};

/**
 * Calculate grade letter from percentage
 * @param {number} percentage
 * @returns {string}
 */
const getGradeLetter = (percentage) => {
  if (percentage >= 90) return GRADE_LETTERS.A_PLUS;
  if (percentage >= 80) return GRADE_LETTERS.A;
  if (percentage >= 70) return GRADE_LETTERS.B_PLUS;
  if (percentage >= 60) return GRADE_LETTERS.B;
  if (percentage >= 50) return GRADE_LETTERS.C_PLUS;
  if (percentage >= 40) return GRADE_LETTERS.C;
  if (percentage >= 33) return GRADE_LETTERS.D;
  return GRADE_LETTERS.F;
};

const MAX_VIOLATIONS = 3; // Auto-submit after this many violations
const DEFAULT_EXAM_DURATION = 60; // minutes
const MAX_FILE_UPLOAD_SIZE = 5 * 1024 * 1024; // 5MB

module.exports = {
  ROLES,
  EXAM_STATUS,
  QUESTION_TYPES,
  SUBMISSION_STATUS,
  VIOLATION_TYPES,
  VIOLATION_SEVERITY,
  GRADE_LETTERS,
  getGradeLetter,
  MAX_VIOLATIONS,
  DEFAULT_EXAM_DURATION,
  MAX_FILE_UPLOAD_SIZE,
};
