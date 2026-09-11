import api from './api';

export const examService = {
    // ── Exam CRUD ─────────────────────────────────────────────────────────────

    getExams: async (params = {}) => {
        const response = await api.get('/exams', { params });
        return response.data;
    },

    getExamById: async (id) => {
        const response = await api.get(`/exams/${id}`);
        return response.data;
    },

    createExam: async (examData) => {
        const response = await api.post('/exams', examData);
        return response.data;
    },

    updateExam: async (id, examData) => {
        const response = await api.put(`/exams/${id}`, examData);
        return response.data;
    },

    deleteExam: async (id) => {
        const response = await api.delete(`/exams/${id}`);
        return response.data;
    },

    publishExam: async (id) => {
        const response = await api.put(`/exams/${id}/publish`);
        return response.data;
    },

    // ── Question CRUD ─────────────────────────────────────────────────────────

    getQuestions: async (examId) => {
        const response = await api.get(`/exams/${examId}/questions`);
        return response.data;
    },

    addQuestion: async (examId, questionData) => {
        const response = await api.post(`/exams/${examId}/questions`, questionData);
        return response.data;
    },

    updateQuestion: async (examId, questionId, data) => {
        const response = await api.put(`/exams/${examId}/questions/${questionId}`, data);
        return response.data;
    },

    deleteQuestion: async (examId, questionId) => {
        const response = await api.delete(`/exams/${examId}/questions/${questionId}`);
        return response.data;
    },

    reorderQuestions: async (examId, order) => {
        const response = await api.put(`/exams/${examId}/questions/reorder`, { order });
        return response.data;
    },
};

export default examService;
