import React, { useState, useEffect } from 'react';
import { Search, Bell, AlertTriangle, CheckSquare, MessageSquare } from 'lucide-react';

export default function Navbar({ user }) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch notifications (mocked for simplicity or loaded dynamically)
  useEffect(() => {
    if (!user) return;
    
    // Default notifications
    const systemNotifs = [
      { id: 1, message: "Welcome to HRFlow System!", type: "info", time: "Just now", read: false },
      { id: 2, message: "Leave request approved for Aditya.", type: "success", time: "2 hours ago", read: false },
      { id: 3, message: "System backup completed successfully.", type: "system", time: "1 day ago", read: true }
    ];
    
    setNotifications(systemNotifs);
    setUnreadCount(systemNotifs.filter(n => !n.read).length);
  }, [user]);

  const markAllRead = () => {
    setNotifications(notifications.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  if (!user) return null;

  return (
    <div style={styles.navbar}>
      {/* Search Bar */}
      <div style={styles.searchContainer}>
        <Search size={18} style={styles.searchIcon} />
        <input 
          type="text" 
          placeholder="Search for employees, documents, tasks..." 
          style={styles.searchInput}
        />
      </div>

      {/* Action items */}
      <div style={styles.actions}>
        
        {/* Notification Bell */}
        <div style={styles.bellContainer}>
          <div style={styles.iconBtn} onClick={() => setShowNotifications(!showNotifications)}>
            <Bell size={20} />
            {unreadCount > 0 && <span style={styles.badge}>{unreadCount}</span>}
          </div>
          
          {showNotifications && (
            <div style={styles.notifDropdown}>
              <div style={styles.dropdownHeader}>
                <span style={styles.dropdownTitle}>Notifications</span>
                <span style={styles.markRead} onClick={markAllRead}>Mark all read</span>
              </div>
              <div style={styles.notifList}>
                {notifications.length === 0 ? (
                  <div style={styles.emptyNotifs}>No notifications</div>
                ) : (
                  notifications.map((notif) => (
                    <div 
                      key={notif.id} 
                      style={{
                        ...styles.notifItem,
                        ...(notif.read ? {} : styles.unreadNotif)
                      }}
                    >
                      <div style={styles.notifIcon}>
                        {notif.type === 'success' ? <CheckSquare size={14} color="#4caf50" /> : 
                         notif.type === 'warning' ? <AlertTriangle size={14} color="#ff9800" /> :
                         <MessageSquare size={14} color="#1976d2" />}
                      </div>
                      <div style={styles.notifTextContainer}>
                        <p style={styles.notifText}>{notif.message}</p>
                        <span style={styles.notifTime}>{notif.time}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Info & Avatar */}
        <div style={styles.userBox}>
          <div style={styles.userInfo}>
            <div style={styles.userName}>{user.first_name} {user.last_name || ''}</div>
            <div style={styles.userDept}>{user.department || 'Corporate'}</div>
          </div>
          <div style={styles.avatar}>
            {user.first_name[0]}{user.last_name ? user.last_name[0] : ''}
          </div>
        </div>

      </div>
    </div>
  );
}

const styles = {
  navbar: {
    height: '70px',
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0 30px',
    position: 'fixed',
    top: 0,
    left: '220px',
    right: 0,
    zIndex: 90,
  },
  searchContainer: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    border: '1.5px solid #e2e8f0',
    borderRadius: '8px',
    padding: '6px 12px',
    width: '320px',
  },
  searchIcon: {
    color: '#94a3b8',
    marginRight: '8px',
  },
  searchInput: {
    border: 'none',
    backgroundColor: 'transparent',
    outline: 'none',
    fontSize: '13.5px',
    color: '#334155',
    width: '100%',
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: '24px',
  },
  bellContainer: {
    position: 'relative',
  },
  iconBtn: {
    width: '40px',
    height: '40px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#64748b',
    cursor: 'pointer',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    position: 'relative',
    transition: 'all 0.2s',
    ':hover': {
      backgroundColor: '#f1f5f9',
      color: '#0f1b4c',
    }
  },
  badge: {
    position: 'absolute',
    top: '-3px',
    right: '-3px',
    backgroundColor: '#ff9800', // Warning/Orange badge
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: 'bold',
    width: '18px',
    height: '18px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid #ffffff',
  },
  notifDropdown: {
    position: 'absolute',
    top: '48px',
    right: 0,
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1)',
    border: '1px solid #e2e8f0',
    width: '320px',
    overflow: 'hidden',
    animation: 'fadeIn 0.2s ease',
  },
  dropdownHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 16px',
    borderBottom: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
  },
  dropdownTitle: {
    fontWeight: '600',
    color: '#0f1b4c',
    fontSize: '14px',
  },
  markRead: {
    fontSize: '11px',
    color: '#1976d2',
    fontWeight: '600',
    cursor: 'pointer',
  },
  notifList: {
    maxHeight: '280px',
    overflowY: 'auto',
  },
  emptyNotifs: {
    padding: '20px',
    textAlign: 'center',
    color: '#94a3b8',
    fontSize: '13px',
  },
  notifItem: {
    display: 'flex',
    gap: '12px',
    padding: '12px 16px',
    borderBottom: '1px solid #f1f5f9',
    transition: 'background 0.2s',
  },
  unreadNotif: {
    backgroundColor: '#f0f4ff',
  },
  notifIcon: {
    width: '24px',
    height: '24px',
    borderRadius: '50%',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  notifTextContainer: {
    flex: 1,
  },
  notifText: {
    fontSize: '12.5px',
    color: '#334155',
    lineHeight: '1.4',
    marginBottom: '2px',
  },
  notifTime: {
    fontSize: '10px',
    color: '#94a3b8',
  },
  userBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  userInfo: {
    textAlign: 'right',
  },
  userName: {
    fontSize: '13.5px',
    fontWeight: '600',
    color: '#0f1b4c',
  },
  userDept: {
    fontSize: '11px',
    color: '#64748b',
  },
  avatar: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    backgroundColor: '#1976d2', // Blue avatar
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 'bold',
    fontSize: '15px',
    border: '2px solid #e2e8f0',
  }
};
