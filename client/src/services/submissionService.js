import api from './api';

const submissionService = {
    /** Start an exam — returns { submission, exam, questions, optionOrders } */
    startExam: async (examId) => {
        const res = await api.post(`/submissions/start/${examId}`);
        return res.data;
    },

    /** Save a single answer */
    saveAnswer: async (submissionId, { questionId, type, response }) => {
        const res = await api.put(`/submissions/${submissionId}/answer`, { questionId, type, response });
        return res.data;
    },

    /** Update question navigation state */
    updateQuestionState: async (submissionId, questionId, status) => {
        const res = await api.put(`/submissions/${submissionId}/state`, { questionId, status });
        return res.data;
    },

    /** Log an anti-cheat event */
    logViolation: async (submissionId, event) => {
        const res = await api.put(`/submissions/${submissionId}/violation`, { event });
        return res.data;
    },

    /** Final submission */
    submitExam: async (submissionId) => {
        const res = await api.put(`/submissions/${submissionId}/submit`);
        return res.data;
    },

    /** Student's submission history */
    getMySubmissions: async () => {
        const res = await api.get('/submissions/my');
        return res.data;
    },

    /** Single submission detail (populates student + exam) */
    getSubmissionById: async (submissionId) => {
        const res = await api.get(`/submissions/${submissionId}`);
        return res.data;
    },

    /** All submissions for an exam (proctor/admin) */
    getExamSubmissions: async (examId) => {
        const res = await api.get(`/submissions/exam/${examId}`);
        return res.data;
    },

    /**
     * Proctor overrides marks for one or more questions in a submission.
     * @param {string} submissionId
     * @param {Array<{questionId: string, awardedMarks: number, feedback?: string}>} overrides
     */
    overrideScore: async (submissionId, overrides) => {
        const res = await api.put(`/submissions/${submissionId}/override`, { overrides });
        return res.data;
    },

    /**
     * Proctor publishes all results for an exam, making them visible to students.
     * @param {string} examId
     */
    publishResults: async (examId) => {
        const res = await api.put(`/submissions/exam/${examId}/publish-results`);
        return res.data;
    },
};

export default submissionService;
