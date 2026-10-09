import api from './api';

const analyticsService = {
    // Admin system-wide stats
    getAdminAnalytics: async () => {
        const response = await api.get('/analytics/admin');
        return response.data;
    },

    // Proctor stats scoped to their own exams
    getProctorAnalytics: async () => {
        const response = await api.get('/analytics/proctor');
        return response.data;
    },

    // Student stats scoped to their own submissions
    getStudentAnalytics: async () => {
        const response = await api.get('/analytics/student');
        return response.data;
    },

    // Per-exam analytics (for proctor or admin)
    getExamAnalytics: async (examId) => {
        const response = await api.get(`/analytics/exam/${examId}`);
        return response.data;
    },
};

export default analyticsService;
