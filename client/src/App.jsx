import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';

// Auth pages
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

// Dashboard pages
import AdminDashboard from './pages/admin/AdminDashboard';
import StudentDashboard from './pages/student/StudentDashboard';
import ProctorDashboard from './pages/proctor/ProctorDashboard';

import { ROLES } from './utils/constants';

function App() {
    return (
        <Router>
            <AuthProvider>
                <Toaster
                    position="top-right"
                    toastOptions={{
                        duration: 3000,
                        style: {
                            background: '#1e1e2a',
                            color: '#f1f1f4',
                            border: '1px solid rgba(255,255,255,0.06)',
                            borderRadius: '10px',
                            fontSize: '0.875rem',
                        },
                        success: {
                            iconTheme: {
                                primary: '#10b981',
                                secondary: '#1e1e2a',
                            },
                        },
                        error: {
                            iconTheme: {
                                primary: '#ef4444',
                                secondary: '#1e1e2a',
                            },
                        },
                    }}
                />

                <Routes>
                    {/* Public routes */}
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />

                    {/* Admin routes */}
                    <Route
                        path="/admin/dashboard"
                        element={
                            <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                                <AdminDashboard />
                            </ProtectedRoute>
                        }
                    />

                    {/* Student routes */}
                    <Route
                        path="/student/dashboard"
                        element={
                            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                                <StudentDashboard />
                            </ProtectedRoute>
                        }
                    />

                    {/* Proctor routes */}
                    <Route
                        path="/proctor/dashboard"
                        element={
                            <ProtectedRoute allowedRoles={[ROLES.PROCTOR]}>
                                <ProctorDashboard />
                            </ProtectedRoute>
                        }
                    />

                    {/* Unauthorized page */}
                    <Route
                        path="/unauthorized"
                        element={
                            <div className="auth-page" id="unauthorized-page">
                                <div className="auth-page__content" style={{ textAlign: 'center' }}>
                                    <h1 style={{ fontSize: '4rem', margin: '0', color: '#f87171' }}>403</h1>
                                    <h2 style={{ marginBottom: '0.5rem' }}>Access Denied</h2>
                                    <p style={{ color: '#9ca3af', marginBottom: '1.5rem' }}>
                                        You don&apos;t have permission to access this page.
                                    </p>
                                    <a
                                        href="/login"
                                        style={{
                                            display: 'inline-block',
                                            padding: '0.75rem 2rem',
                                            background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                                            color: '#fff',
                                            borderRadius: '10px',
                                            fontWeight: '600',
                                            textDecoration: 'none',
                                        }}
                                    >
                                        Go to Login
                                    </a>
                                </div>
                            </div>
                        }
                    />

                    {/* Default redirect */}
                    <Route path="/" element={<Navigate to="/login" replace />} />

                    {/* 404 page */}
                    <Route
                        path="*"
                        element={
                            <div className="auth-page" id="not-found-page">
                                <div className="auth-page__content" style={{ textAlign: 'center' }}>
                                    <h1 style={{ fontSize: '4rem', margin: '0', color: '#6366f1' }}>404</h1>
                                    <h2 style={{ marginBottom: '0.5rem' }}>Page Not Found</h2>
                                    <p style={{ color: '#9ca3af', marginBottom: '1.5rem' }}>
                                        The page you&apos;re looking for doesn&apos;t exist.
                                    </p>
                                    <a
                                        href="/login"
                                        style={{
                                            display: 'inline-block',
                                            padding: '0.75rem 2rem',
                                            background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                                            color: '#fff',
                                            borderRadius: '10px',
                                            fontWeight: '600',
                                            textDecoration: 'none',
                                        }}
                                    >
                                        Go to Login
                                    </a>
                                </div>
                            </div>
                        }
                    />
                </Routes>
            </AuthProvider>
        </Router>
    );
}

export default App;
