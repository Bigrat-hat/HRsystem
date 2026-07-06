import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, Users, FolderTree, KeyRound, CreditCard, BarChart3, Settings, 
  Clock, CalendarCheck, ClipboardList, TrendingUp, LogOut, CheckSquare, UserCheck, ShieldAlert
} from 'lucide-react';

export default function Sidebar({ user, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  
  if (!user) return null;

  // Get menu items based on role
  const getMenuItems = () => {
    switch (user.role) {
      case 'Super Admin':
        return [
          { name: 'Dashboard', path: '/superadmin', icon: LayoutDashboard },
          { name: 'Employees', path: '/superadmin/employees', icon: Users },
          { name: 'Departments', path: '/superadmin/departments', icon: FolderTree },
          { name: 'Roles & Permissions', path: '/superadmin/roles', icon: KeyRound },
          { name: 'Payroll', path: '/superadmin/payroll', icon: CreditCard },
          { name: 'Reports', path: '/superadmin/reports', icon: BarChart3 },
          { name: 'System Settings', path: '/superadmin/settings', icon: Settings },
        ];
      case 'HR Admin':
        return [
          { name: 'Dashboard', path: '/hradmin', icon: LayoutDashboard },
          { name: 'Employees', path: '/hradmin/employees', icon: Users },
          { name: 'Attendance', path: '/hradmin/attendance', icon: Clock },
          { name: 'Leave Management', path: '/hradmin/leaves', icon: CalendarCheck },
          { name: 'Payroll', path: '/hradmin/payroll', icon: CreditCard },
          { name: 'Onboarding', path: '/hradmin/onboarding', icon: UserCheck },
          { name: 'Performance', path: '/hradmin/performance', icon: TrendingUp },
        ];
      case 'Manager':
        return [
          { name: 'Dashboard', path: '/manager', icon: LayoutDashboard },
          { name: 'My Team', path: '/manager/team', icon: Users },
          { name: 'Attendance', path: '/manager/attendance', icon: Clock },
          { name: 'Leave Approvals', path: '/manager/leaves', icon: CalendarCheck },
          { name: 'Performance', path: '/manager/performance', icon: TrendingUp },
          { name: 'Tasks', path: '/manager/tasks', icon: CheckSquare },
        ];
      case 'Employee':
        return [
          { name: 'Dashboard', path: '/employee', icon: LayoutDashboard },
          { name: 'Attendance', path: '/employee/attendance', icon: Clock },
          { name: 'My Leaves', path: '/employee/leaves', icon: CalendarCheck },
          { name: 'My Payslips', path: '/employee/payslips', icon: CreditCard },
          { name: 'Onboarding', path: '/employee/onboarding', icon: ClipboardList },
          { name: 'Profile', path: '/employee/profile', icon: Settings },
        ];
      default:
        return [];
    }
  };

  const menuItems = getMenuItems();

  return (
    <div style={styles.sidebar}>
      {/* Brand Header */}
      <div style={styles.brand} onClick={() => navigate('/')}>
        <div style={styles.logoIcon}>HF</div>
        <span style={styles.logoText}>HRFlow</span>
      </div>

      {/* Menu List */}
      <div style={styles.menuContainer}>
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <div 
              key={item.name} 
              onClick={() => navigate(item.path)}
              style={{
                ...styles.menuItem,
                ...(isActive ? styles.activeMenuItem : {})
              }}
            >
              <Icon size={18} style={isActive ? styles.activeIcon : styles.menuIcon} />
              <span>{item.name}</span>
            </div>
          );
        })}
      </div>

      {/* Profile & Logout Footer */}
      <div style={styles.footer}>
        <div style={styles.profileBox}>
          <div style={styles.avatar}>
            {user.first_name[0]}{user.last_name ? user.last_name[0] : ''}
          </div>
          <div style={styles.profileInfo}>
            <div style={styles.profileName}>{user.first_name} {user.last_name || ''}</div>
            <div style={styles.profileRole}>{user.role}</div>
          </div>
        </div>
        
        <button onClick={onLogout} style={styles.logoutBtn}>
          <LogOut size={16} style={{ marginRight: 8 }} />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );
}

const styles = {
  sidebar: {
    width: '220px',
    backgroundColor: '#0f1b4c',
    color: '#ffffff',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    position: 'fixed',
    top: 0,
    left: 0,
    zIndex: 100,
    borderRight: '1px solid rgba(255,255,255,0.1)',
  },
  brand: {
    height: '70px',
    display: 'flex',
    alignItems: 'center',
    padding: '0 20px',
    gap: '10px',
    cursor: 'pointer',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
  },
  logoIcon: {
    backgroundColor: '#26a69a',
    color: '#ffffff',
    fontWeight: 'bold',
    width: '28px',
    height: '28px',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '12px',
  },
  logoText: {
    fontSize: '18px',
    fontWeight: '700',
    letterSpacing: '0.5px',
  },
  menuContainer: {
    flex: 1,
    padding: '20px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    overflowY: 'auto',
  },
  menuItem: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px 14px',
    borderRadius: '8px',
    cursor: 'pointer',
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '500',
    fontSize: '13.5px',
    transition: 'all 0.2s ease',
    gap: '12px',
    ':hover': {
      backgroundColor: 'rgba(255,255,255,0.05)',
      color: '#ffffff',
    }
  },
  activeMenuItem: {
    backgroundColor: '#1976d2', // Active blue
    color: '#ffffff',
    fontWeight: '600',
  },
  menuIcon: {
    color: 'rgba(255,255,255,0.6)',
  },
  activeIcon: {
    color: '#ffffff',
  },
  footer: {
    padding: '15px',
    borderTop: '1px solid rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  profileBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '15px',
  },
  avatar: {
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    backgroundColor: '#26a69a',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 'bold',
    fontSize: '14px',
    boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
  },
  profileInfo: {
    flex: 1,
    overflow: 'hidden',
  },
  profileName: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#ffffff',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    overflow: 'hidden',
  },
  profileRole: {
    fontSize: '11px',
    color: 'rgba(255,255,255,0.5)',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    overflow: 'hidden',
  },
  logoutBtn: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(244, 67, 54, 0.1)',
    border: '1px solid rgba(244, 67, 54, 0.2)',
    borderRadius: '6px',
    color: '#ff8a80',
    padding: '8px 10px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
    ':hover': {
      backgroundColor: '#f44336',
      color: '#ffffff',
    }
  }
};
