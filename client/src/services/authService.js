import api from './api';

export const authService = {
    // Registration — two-step OTP flow
    sendOTP: (data) => api.post('/auth/register/send-otp', data),
    verifyOTP: (data) => api.post('/auth/register/verify-otp', data),
    resendOTP: (data) => api.post('/auth/register/resend-otp', data),

    // Login — email + password only
    login: (data) => api.post('/auth/login', data),

    // Set password for Google-registered users
    setPassword: (data) => api.post('/auth/set-password', data),

    // Common
    logout: () => api.post('/auth/logout'),
    getMe: () => api.get('/auth/me'),
    updateProfile: (data) => api.put('/auth/profile', data),
    changePassword: (data) => api.put('/auth/password', data),
};

export default authService;
