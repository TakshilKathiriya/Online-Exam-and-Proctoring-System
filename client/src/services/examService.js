import api from './api';

export const examService = {
    // Get exams (backend filters by proctor creator automatically)
    getExams: async (params = {}) => {
        const response = await api.get('/exams', { params });
        return response.data;
    },

    // Get single exam by ID
    getExamById: async (id) => {
        const response = await api.get(`/exams/${id}`);
        return response.data;
    },

    // Create new exam (automatically attaches logged-in proctor as createdBy)
    createExam: async (examData) => {
        const response = await api.post('/exams', examData);
        return response.data;
    },

    // Update existing exam
    updateExam: async (id, examData) => {
        const response = await api.put(`/exams/${id}`, examData);
        return response.data;
    },

    // Delete exam
    deleteExam: async (id) => {
        const response = await api.delete(`/exams/${id}`);
        return response.data;
    },
};

export default examService;
