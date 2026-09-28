import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import DashboardLayout from './components/layout/DashboardLayout';

// Auth pages
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import GoogleCallbackPage from './pages/auth/GoogleCallbackPage';
import VerifyEmailPage from './pages/auth/VerifyEmailPage';
import SetPasswordPage from './pages/auth/SetPasswordPage';

// Shared pages
import NotFound from './pages/shared/NotFound';
import Unauthorized from './pages/shared/Unauthorized';

// Dashboard / Admin pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminManageExams from './pages/admin/ManageExams';
import ManageUsers from './pages/admin/ManageUsers';
import ExamResults from './pages/admin/ExamResults';

// Student pages
import StudentDashboard from './pages/student/StudentDashboard';
import AvailableExams from './pages/student/AvailableExams';
import MyResults from './pages/student/MyResults';
import ExamReview from './pages/student/ExamReview';
import TakeExam from './pages/student/TakeExam';

// Proctor pages
import ProctorDashboard from './pages/proctor/ProctorDashboard';
import ManageExams from './pages/proctor/ManageExams';
import CreateExam from './pages/proctor/CreateExam';
import MonitorExam from './pages/proctor/MonitorExam';
import ViolationLogs from './pages/proctor/ViolationLogs';
import ProctorPendingPage from './pages/proctor/ProctorPendingPage';
import ExamSubmissions from './pages/proctor/ExamSubmissions';
import SubmissionReview from './pages/proctor/SubmissionReview';

import { ROLES } from './utils/constants';

function App() {
    return (
        <AuthProvider>
            <SocketProvider>
                <Router>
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
                        {/* Step 2 of manual registration — OTP verification */}
                        <Route path="/verify-email" element={<VerifyEmailPage />} />
                        {/* Google OAuth callback — reads token from URL fragment */}
                        <Route path="/auth/google/success" element={<GoogleCallbackPage />} />
                        {/* One-time password setup for Google-registered users */}
                        <Route path="/set-password" element={<SetPasswordPage />} />

                        {/* Admin routes wrapped in DashboardLayout */}
                        <Route
                            element={
                                <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                                    <DashboardLayout />
                                </ProtectedRoute>
                            }
                        >
                            <Route path="/admin/dashboard" element={<AdminDashboard />} />
                            <Route path="/admin/users" element={<ManageUsers />} />
                            <Route path="/admin/exams" element={<AdminManageExams />} />
                            <Route path="/admin/exams/create" element={<CreateExam />} />
                            <Route path="/admin/exams/:examId/edit" element={<CreateExam />} />
                            <Route path="/admin/exams/:examId/results" element={<ExamResults />} />
                            <Route path="/admin/results" element={<ExamResults />} />
                            <Route path="/admin/violations" element={<ViolationLogs />} />
                        </Route>

                        {/* Student routes wrapped in DashboardLayout */}
                        <Route
                            element={
                                <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                                    <DashboardLayout />
                                </ProtectedRoute>
                            }
                        >
                            <Route path="/student/dashboard" element={<StudentDashboard />} />
                            <Route path="/student/exams" element={<AvailableExams />} />
                            <Route path="/student/results" element={<MyResults />} />
                            <Route path="/student/submissions/:submissionId/review" element={<ExamReview />} />
                            <Route path="/student/exams/:examId/review" element={<ExamReview />} />
                        </Route>

                        {/* Student Take Exam page (no sidebar/navbar layout to prevent exit violations) */}
                        <Route
                            path="/student/exams/:examId/take"
                            element={
                                <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
                                    <TakeExam />
                                </ProtectedRoute>
                            }
                        />

                        {/* Proctor routes wrapped in DashboardLayout */}
                        <Route
                            element={
                                <ProtectedRoute allowedRoles={[ROLES.PROCTOR]}>
                                    <DashboardLayout />
                                </ProtectedRoute>
                            }
                        >
                            <Route path="/proctor/dashboard" element={<ProctorDashboard />} />
                            <Route path="/proctor/exams" element={<ManageExams />} />
                            <Route path="/proctor/exams/create" element={<CreateExam />} />
                            <Route path="/proctor/exams/:examId/edit" element={<CreateExam />} />
                            <Route path="/proctor/exams/:examId/submissions" element={<ExamSubmissions />} />
                            <Route path="/proctor/exams/:examId/submissions/:submissionId/review" element={<SubmissionReview />} />
                            <Route path="/proctor/exams/:examId/results" element={<ExamResults />} />
                            <Route path="/proctor/results" element={<ExamResults />} />
                            <Route path="/proctor/monitor" element={<MonitorExam />} />
                            <Route path="/proctor/violations" element={<ViolationLogs />} />
                        </Route>

                        {/* Proctor pending approval page (standalone view, no sidebar dashboard layout) */}
                        <Route
                            path="/proctor/pending"
                            element={
                                <ProtectedRoute allowedRoles={[ROLES.PROCTOR]}>
                                    <ProctorPendingPage />
                                </ProtectedRoute>
                            }
                        />

                        {/* Unauthorized page */}
                        <Route path="/unauthorized" element={<Unauthorized />} />

                        {/* Default redirect */}
                        <Route path="/" element={<Navigate to="/login" replace />} />

                        {/* 404 page */}
                        <Route path="*" element={<NotFound />} />
                    </Routes>
                </Router>
            </SocketProvider>
        </AuthProvider>
    );
}

export default App;
