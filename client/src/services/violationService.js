import api from './api';

const violationService = {
    // Get all violations for an exam
    getViolationsByExam: async (examId) => {
        return api.get(`/violations/exam/${examId}`);
    },

    // Get all violations for a submission
    getViolationsBySubmission: async (submissionId) => {
        return api.get(`/violations/submission/${submissionId}`);
    },

    // Get all violations across exams (with pagination & filters)
    getAllViolations: async (params = {}) => {
        return api.get('/violations', { params });
    },

    // Review a violation
    reviewViolation: async (violationId) => {
        return api.put(`/violations/${violationId}/review`);
    },
};

export default violationService;
