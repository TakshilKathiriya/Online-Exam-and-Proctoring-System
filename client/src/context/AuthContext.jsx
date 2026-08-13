import { createContext, useState, useEffect, useCallback } from 'react';
import authService from '../services/authService';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Load user from token on mount
    const loadUser = useCallback(async () => {
        const token = localStorage.getItem('token');
        if (!token) {
            setLoading(false);
            return;
        }

        try {
            const res = await authService.getMe();
            setUser(res.data.data);
            setError(null);
        } catch (err) {
            localStorage.removeItem('token');
            setUser(null);
            setError(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadUser();
    }, [loadUser]);

    // Login
    const login = async (credentials) => {
        try {
            setError(null);
            const res = await authService.login(credentials);
            const { user: userData, token } = res.data.data;
            localStorage.setItem('token', token);
            setUser(userData);
            return userData;
        } catch (err) {
            const message = err.response?.data?.message || 'Login failed';
            setError(message);
            throw new Error(message);
        }
    };

    // Register
    const register = async (data) => {
        try {
            setError(null);
            const res = await authService.register(data);
            const { user: userData, token } = res.data.data;
            localStorage.setItem('token', token);
            setUser(userData);
            return userData;
        } catch (err) {
            const message = err.response?.data?.message || 'Registration failed';
            setError(message);
            throw new Error(message);
        }
    };

    // Logout
    const logout = async () => {
        try {
            await authService.logout();
        } catch (err) {
            // Ignore logout API errors
        } finally {
            localStorage.removeItem('token');
            setUser(null);
        }
    };

    const value = {
        user,
        loading,
        error,
        login,
        register,
        logout,
        loadUser,
        setError,
        isAuthenticated: !!user,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
