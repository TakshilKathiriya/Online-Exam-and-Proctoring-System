import { createContext, useContext, useState, useEffect, useCallback } from 'react';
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
            return res.data.data;
        } catch (err) {
            localStorage.removeItem('token');
            setUser(null);
            setError(null);
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadUser();
    }, [loadUser]);

    // Step 1: Send OTP for registration
    const sendOTP = async (data) => {
        try {
            setError(null);
            await authService.sendOTP(data);
        } catch (err) {
            const message = err.response?.data?.message || 'Failed to send OTP';
            setError(message);
            throw new Error(message);
        }
    };

    // Step 2: Verify OTP and complete registration
    const verifyOTP = async (data) => {
        try {
            setError(null);
            const res = await authService.verifyOTP(data);
            const { user: userData, token } = res.data.data;
            localStorage.setItem('token', token);
            setUser(userData);
            return userData;
        } catch (err) {
            const message = err.response?.data?.message || 'OTP verification failed';
            setError(message);
            throw new Error(message);
        }
    };

    // Resend OTP
    const resendOTP = async (email) => {
        try {
            setError(null);
            await authService.resendOTP({ email });
        } catch (err) {
            const message = err.response?.data?.message || 'Failed to resend OTP';
            setError(message);
            throw new Error(message);
        }
    };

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
            const extra = err.response?.data?.data || {};
            setError(message);
            const thrownError = new Error(message);
            thrownError.needsPassword = !!extra.needsPassword;
            throw thrownError;
        }
    };

    // Set password (for Google-registered users)
    const setPassword = async (password) => {
        try {
            setError(null);
            const res = await authService.setPassword({ password });
            const { user: userData, token } = res.data.data;
            localStorage.setItem('token', token);
            setUser(userData);
            return userData;
        } catch (err) {
            const message = err.response?.data?.message || 'Failed to set password';
            setError(message);
            throw new Error(message);
        }
    };

    // Save registration photo & face reference
    const saveRegistrationPhoto = async (data) => {
        try {
            setError(null);
            const res = await authService.saveRegistrationPhoto(data);
            const updatedUser = res.data?.data?.user || res.data?.data;
            if (updatedUser) {
                setUser(prev => ({ ...prev, ...updatedUser }));
            }
            return updatedUser;
        } catch (err) {
            const message = err.response?.data?.message || 'Failed to save registration photo';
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
        setUser,
        loading,
        error,
        login,
        sendOTP,
        verifyOTP,
        resendOTP,
        setPassword,
        saveRegistrationPhoto,
        logout,
        loadUser,
        setError,
        isAuthenticated: !!user,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export default AuthContext;

