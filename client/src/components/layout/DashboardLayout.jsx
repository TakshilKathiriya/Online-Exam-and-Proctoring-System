import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import Footer from './Footer';

const DashboardLayout = ({ children }) => {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const location = useLocation();

    // Hide layout shell entirely on the exam-taking page
    const isTakeExam = location.pathname.includes('/take');
    if (isTakeExam) return <>{children || <Outlet />}</>;

    const toggleSidebar = () => setSidebarOpen(!sidebarOpen);
    const closeSidebar = () => setSidebarOpen(false);

    return (
        <div className="layout-wrapper" id="dashboard-layout">
            <Navbar onToggleSidebar={toggleSidebar} />
            
            <div className="layout-container">
                <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />
                
                <main className="layout-content">
                    <div className="layout-page-container">
                        {children || <Outlet />}
                    </div>
                    <Footer />
                </main>
            </div>
        </div>
    );
};

export default DashboardLayout;
