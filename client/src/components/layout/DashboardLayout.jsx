import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import Footer from './Footer';

const DashboardLayout = ({ children }) => {
    const [sidebarOpen, setSidebarOpen] = useState(false);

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
