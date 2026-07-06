import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import HRAdminDashboard from './pages/HRAdminDashboard';
import ManagerDashboard from './pages/ManagerDashboard';
import EmployeeDashboard from './pages/EmployeeDashboard';

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    // Check if token exists in localStorage
    const savedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    
    if (savedUser && token) {
      setUser(JSON.parse(savedUser));
    }
    setAuthChecked(true);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  if (!authChecked) {
    return <div style={styles.loading}>Loading HRFlow portal...</div>;
  }

  return (
    <Router>
      {user ? (
        <div style={styles.appContainer}>
          {/* Logged in layout */}
          <Sidebar user={user} onLogout={handleLogout} />
          <div style={styles.mainLayout}>
            <Navbar user={user} />
            <div style={styles.contentBody}>
              <Routes>
                {/* Dashboard Redirection route */}
                <Route 
                  path="/" 
                  element={
                    user.role === 'Super Admin' ? <Navigate to="/superadmin" /> :
                    user.role === 'HR Admin' ? <Navigate to="/hradmin" /> :
                    user.role === 'Manager' ? <Navigate to="/manager" /> :
                    <Navigate to="/employee" />
                  } 
                />

                {/* Dashboard Views */}
                <Route path="/superadmin/*" element={<SuperAdminDashboard user={user} />} />
                <Route path="/hradmin/*" element={<HRAdminDashboard user={user} />} />
                <Route path="/manager/*" element={<ManagerDashboard user={user} />} />
                <Route path="/employee/*" element={<EmployeeDashboard user={user} />} />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" />} />
              </Routes>
            </div>
          </div>
        </div>
      ) : (
        <Routes>
          <Route path="/login" element={<Login setAuth={setUser} />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      )}
    </Router>
  );
}

const styles = {
  appContainer: {
    minHeight: '100vh',
    display: 'flex',
    backgroundColor: '#f0f4ff', // Dashboard background #f0f4ff
  },
  mainLayout: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    marginLeft: '220px', // Sidebar space
    paddingTop: '70px',  // Navbar space
    position: 'relative',
    minWidth: 0,
  },
  contentBody: {
    flex: 1,
    overflowY: 'auto',
    backgroundColor: '#f0f4ff', // Matches color system
  },
  loading: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: '100vh',
    fontSize: '16px',
    fontWeight: '600',
    color: '#0f1b4c',
  }
};
