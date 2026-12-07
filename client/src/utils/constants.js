export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/+$/, '');
export const SOCKET_URL = API_URL.replace(/\/api\/v1$/, '');

export const ROLES = {
    ADMIN: 'admin',
    STUDENT: 'student',
    PROCTOR: 'proctor',
};

export const ROLE_LABELS = {
    [ROLES.ADMIN]: 'Admin',
    [ROLES.STUDENT]: 'Student',
    [ROLES.PROCTOR]: 'Proctor',
};

export const DASHBOARD_ROUTES = {
    [ROLES.ADMIN]: '/admin/dashboard',
    [ROLES.STUDENT]: '/student/dashboard',
    [ROLES.PROCTOR]: '/proctor/dashboard',
};
