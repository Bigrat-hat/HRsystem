import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import StatCard from '../components/StatCard';
import BarChart from '../components/Charts/BarChart';
import DonutChart from '../components/Charts/DonutChart';
import { Shield, Trash2, Edit, Plus, UserPlus, Eye, Settings, Terminal } from 'lucide-react';
import { API_BASE } from '../config';

export default function SuperAdminDashboard({ user }) {
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: 'admin123',
    role: 'Employee',
    department: 'Engineering',
    manager_id: '',
    salary: 0
  });

  const [activeTab, setActiveTab] = useState('users'); // users, audit, settings
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    if (path.includes('settings')) {
      setActiveTab('settings');
    } else if (path.includes('audit') || path.includes('reports') || path.includes('departments') || path.includes('roles') || path.includes('payroll')) {
      setActiveTab('audit');
    } else {
      setActiveTab('users');
    }
  }, [location]);

  const token = localStorage.getItem('token');

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setUsers(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/audit-logs`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setAuditLogs(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchUsers(), fetchAuditLogs()]);
      setLoading(false);
    };
    init();
  }, []);

  const handleOpenCreateModal = () => {
    setEditingUser(null);
    setFormData({
      first_name: '',
      last_name: '',
      email: '',
      password: 'admin123',
      role: 'Employee',
      department: 'Engineering',
      manager_id: '',
      salary: 75000
    });
    setShowUserModal(true);
  };

  const handleOpenEditModal = (targetUser) => {
    setEditingUser(targetUser.id);
    setFormData({
      first_name: targetUser.first_name,
      last_name: targetUser.last_name,
      email: targetUser.email,
      password: '', // Don't edit password here
      role: targetUser.role,
      department: targetUser.department || '',
      manager_id: targetUser.manager_id || '',
      salary: targetUser.salary || 0
    });
    setShowUserModal(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    const url = editingUser 
      ? `${API_BASE}/api/auth/users/${editingUser}` 
      : `${API_BASE}/api/auth/users`;
    
    const method = editingUser ? 'PUT' : 'POST';

    const payload = { ...formData };
    if (payload.manager_id === '') {
      payload.manager_id = null;
    } else {
      payload.manager_id = parseInt(payload.manager_id);
    }
    payload.salary = parseFloat(payload.salary);

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Save failed');

      alert(editingUser ? 'User updated successfully!' : 'User created successfully!');
      setShowUserModal(false);
      fetchUsers();
      fetchAuditLogs();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteUser = async (targetId) => {
    if (!window.confirm("Are you sure you want to delete this user? This will remove all their data permanently.")) return;

    try {
      const res = await fetch(`${API_BASE}/api/auth/users/${targetId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Delete failed');

      alert("User deleted successfully!");
      fetchUsers();
      fetchAuditLogs();
    } catch (err) {
      alert(err.message);
    }
  };

  // Stats calculation
  const totalEmployees = users.length;
  const totalDepts = new Set(users.map(u => u.department).filter(Boolean)).size;
  const activeUsers = users.filter(u => u.role !== '').length;
  const totalPayroll = users.reduce((sum, u) => sum + (u.salary || 0), 0);

  // Group by department for Bar Chart
  const deptSalaryData = {};
  users.forEach(u => {
    if (u.department) {
      deptSalaryData[u.department] = (deptSalaryData[u.department] || 0) + (u.salary || 0);
    }
  });

  const salaryChartData = Object.keys(deptSalaryData).map(dept => ({
    month: dept.substring(0, 5), // abbreviation
    value: Math.round(deptSalaryData[dept] / 1000) // in $k
  }));

  // Employee structure donut data
  const deptCounts = {};
  users.forEach(u => {
    if (u.department) {
      deptCounts[u.department] = (deptCounts[u.department] || 0) + 1;
    }
  });

  const donutColors = ['#1976d2', '#42a5f5', '#90caf9', '#e3f2fd'];
  const employeeStructureData = Object.keys(deptCounts).map((dept, index) => ({
    label: dept,
    value: deptCounts[dept],
    color: donutColors[index % donutColors.length]
  }));

  return (
    <div style={styles.container}>
      {/* Welcome Title */}
      <div style={styles.header}>
        <h1 style={styles.title}>Hello, {user.first_name}!</h1>
        <p style={styles.subtitle}>Super Admin Panel — Control tower and audit log console.</p>
      </div>

      {/* Stat Cards Row */}
      <div style={styles.statsRow}>
        <StatCard 
          label="Total Employees" 
          value={totalEmployees} 
          change="12" 
          isPositive={true} 
          ringColor="#1976d2" 
          ringPercentage={75} 
        />
        <StatCard 
          label="Total Departments" 
          value={totalDepts} 
          change="4" 
          isPositive={true} 
          ringColor="#ff9800" 
          ringPercentage={50} 
        />
        <StatCard 
          label="Annual Payout" 
          value={`₹${Math.round(totalPayroll / 1000)}k`} 
          change="8.5" 
          isPositive={true} 
          ringColor="#4caf50" 
          ringPercentage={85} 
        />
        <StatCard 
          label="Active Admins" 
          value={users.filter(u => u.role.includes('Admin')).length} 
          change="0" 
          isPositive={true} 
          ringColor="#e91e63" 
          ringPercentage={100} 
        />
      </div>

      {/* Charts Row */}
      <div style={styles.chartsRow}>
        <BarChart data={salaryChartData.length > 0 ? salaryChartData : undefined} />
        <DonutChart 
          title="Employee Distribution" 
          data={employeeStructureData} 
          totalLabel="Employees" 
        />
      </div>

      {/* Main workspace section with tab selector */}
      <div style={styles.workspaceCard}>
        <div style={styles.tabHeader}>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'users' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('users')}
          >
            <UserPlus size={16} style={{ marginRight: 6 }} />
            Manage Users
          </button>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'audit' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('audit')}
          >
            <Terminal size={16} style={{ marginRight: 6 }} />
            Audit Logs
          </button>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'settings' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={16} style={{ marginRight: 6 }} />
            System Settings
          </button>
        </div>

        <div style={styles.tabContent}>
          {activeTab === 'users' && (
            <div>
              <div style={styles.actionHeader}>
                <h3>User Accounts</h3>
                <button style={styles.addBtn} onClick={handleOpenCreateModal}>
                  <Plus size={16} style={{ marginRight: 4 }} />
                  Create User
                </button>
              </div>

              {loading ? <p>Loading accounts...</p> : (
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th style={styles.th}>Name</th>
                      <th style={styles.th}>Email</th>
                      <th style={styles.th}>Role</th>
                      <th style={styles.th}>Department</th>
                      <th style={styles.th}>Salary (INR)</th>
                      <th style={styles.th}>Join Date</th>
                      <th style={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u.id} style={styles.tr}>
                        <td style={styles.td}><b>{u.first_name} {u.last_name}</b></td>
                        <td style={styles.td}>{u.email}</td>
                        <td style={styles.td}>
                          <span style={{
                            ...styles.roleBadge,
                            backgroundColor: u.role === 'Super Admin' ? '#ffebee' : 
                                             u.role === 'HR Admin' ? '#e0f2f1' : 
                                             u.role === 'Manager' ? '#e0f7fa' : '#f1f5f9',
                            color: u.role === 'Super Admin' ? '#c62828' : 
                                   u.role === 'HR Admin' ? '#00695c' : 
                                   u.role === 'Manager' ? '#00838f' : '#475569',
                          }}>
                            {u.role}
                          </span>
                        </td>
                        <td style={styles.td}>{u.department || '-'}</td>
                        <td style={styles.td}>₹{(u.salary || 0).toLocaleString()}</td>
                        <td style={styles.td}>{u.join_date}</td>
                        <td style={styles.td}>
                          <div style={styles.actionsCell}>
                            <button style={styles.editBtn} onClick={() => handleOpenEditModal(u)}>
                              <Edit size={14} />
                            </button>
                            {u.email !== 'superadmin@hrflow.com' && (
                              <button style={styles.deleteBtn} onClick={() => handleDeleteUser(u.id)}>
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'audit' && (
            <div>
              <h3>Security & Audit Trails</h3>
              <p style={{ color: '#94a3b8', fontSize: '12px', marginBottom: '15px' }}>
                Chronological ledger of security operations performed on the server.
              </p>
              {loading ? <p>Loading audit trails...</p> : (
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th style={styles.th}>Timestamp</th>
                      <th style={styles.th}>Initiator</th>
                      <th style={styles.th}>Action</th>
                      <th style={styles.th}>Target Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map(log => (
                      <tr key={log.id} style={styles.tr}>
                        <td style={styles.td}><span style={styles.codeText}>{log.timestamp}</span></td>
                        <td style={styles.td}>{log.first_name ? `${log.first_name} ${log.last_name}` : 'System'} ({log.email || 'cron'})</td>
                        <td style={styles.td}><b style={{ color: '#0f1b4c' }}>{log.action}</b></td>
                        <td style={styles.td}><span style={styles.codeText}>{log.target}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <div style={styles.settingsForm}>
              <h3>Application Global Configuration</h3>
              <div style={styles.formGroup}>
                <label style={styles.label}>Company Brand Name</label>
                <input type="text" defaultValue="HRFlow Systems Inc." style={styles.input} />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>Auth Token Expiry (Hours)</label>
                <input type="number" defaultValue="8" style={styles.input} />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>SMTP Alert Port</label>
                <input type="text" defaultValue="587" style={styles.input} />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label}>System Log Location</label>
                <input type="text" readOnly value="C:\Users\gaura\.gemini\antigravity\scratch\hrflow\backend\hrflow.db" style={styles.input} />
              </div>
              <button style={styles.addBtn} onClick={() => alert("Settings updated! (Mock)")}>
                Save System Settings
              </button>
            </div>
          )}
        </div>
      </div>

      {/* User Create/Edit Modal */}
      {showUserModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h2>{editingUser ? "Edit User Profile" : "Create New User Account"}</h2>
            <form onSubmit={handleSaveUser} style={styles.modalForm}>
              <div style={styles.grid2}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>First Name</label>
                  <input 
                    type="text" 
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    required 
                    style={styles.input} 
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Last Name</label>
                  <input 
                    type="text" 
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    required 
                    style={styles.input} 
                  />
                </div>
              </div>

              <div style={styles.grid2}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Email Address</label>
                  <input 
                    type="email" 
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required 
                    style={styles.input} 
                  />
                </div>
                {!editingUser && (
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Password (Default)</label>
                    <input 
                      type="text" 
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      required 
                      style={styles.input} 
                    />
                  </div>
                )}
              </div>

              <div style={styles.grid3}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Role</label>
                  <select 
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    style={styles.input}
                  >
                    <option value="Super Admin">Super Admin</option>
                    <option value="HR Admin">HR Admin</option>
                    <option value="Manager">Manager</option>
                    <option value="Employee">Employee</option>
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Department</label>
                  <select 
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    style={styles.input}
                  >
                    <option value="Management">Management</option>
                    <option value="HR">HR</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Sales">Sales</option>
                    <option value="Marketing">Marketing</option>
                  </select>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Manager ID (Optional)</label>
                  <input 
                    type="number" 
                    value={formData.manager_id}
                    onChange={(e) => setFormData({ ...formData, manager_id: e.target.value })}
                    style={styles.input} 
                    placeholder="e.g. 3"
                  />
                </div>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Annual Salary (INR)</label>
                <input 
                  type="number" 
                  value={formData.salary}
                  onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
                  required 
                  style={styles.input} 
                />
              </div>

              <div style={styles.modalActions}>
                <button type="button" onClick={() => setShowUserModal(false)} style={styles.cancelBtn}>
                  Cancel
                </button>
                <button type="submit" style={styles.saveBtn}>
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    padding: '30px',
  },
  header: {
    marginBottom: '25px',
  },
  title: {
    fontSize: '28px',
    fontWeight: '700',
    color: '#0f1b4c',
  },
  subtitle: {
    color: '#546e7a',
    fontSize: '14px',
    marginTop: '4px',
  },
  statsRow: {
    display: 'flex',
    gap: '20px',
    flexWrap: 'wrap',
    marginBottom: '30px',
  },
  chartsRow: {
    display: 'flex',
    gap: '20px',
    flexWrap: 'wrap',
    marginBottom: '30px',
  },
  workspaceCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    overflow: 'hidden',
  },
  tabHeader: {
    display: 'flex',
    borderBottom: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    padding: '0 20px',
  },
  tabBtn: {
    display: 'flex',
    alignItems: 'center',
    padding: '16px 20px',
    border: 'none',
    backgroundColor: 'transparent',
    color: '#64748b',
    fontWeight: '600',
    cursor: 'pointer',
    borderBottom: '3px solid transparent',
    fontSize: '13.5px',
  },
  activeTabBtn: {
    color: '#1976d2',
    borderBottom: '3px solid #1976d2',
  },
  tabContent: {
    padding: '24px',
  },
  actionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  addBtn: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#26a69a',
    color: '#ffffff',
    border: 'none',
    padding: '10px 16px',
    borderRadius: '8px',
    fontWeight: '600',
    cursor: 'pointer',
    fontSize: '13px',
    transition: 'background 0.2s',
    ':hover': {
      backgroundColor: '#00796b',
    }
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  thRow: {
    borderBottom: '2px solid #e2e8f0',
  },
  th: {
    padding: '12px 16px',
    color: '#475569',
    fontWeight: '600',
    fontSize: '13px',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
    ':hover': {
      backgroundColor: '#f8fafc',
    }
  },
  td: {
    padding: '14px 16px',
    color: '#334155',
    fontSize: '13px',
  },
  roleBadge: {
    padding: '3px 8px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: '700',
  },
  actionsCell: {
    display: 'flex',
    gap: '8px',
  },
  editBtn: {
    backgroundColor: '#f1f5f9',
    border: 'none',
    borderRadius: '6px',
    padding: '6px',
    cursor: 'pointer',
    color: '#475569',
  },
  deleteBtn: {
    backgroundColor: '#ffebee',
    border: 'none',
    borderRadius: '6px',
    padding: '6px',
    cursor: 'pointer',
    color: '#c62828',
  },
  codeText: {
    fontFamily: 'monospace',
    backgroundColor: '#f1f5f9',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '12px',
  },
  settingsForm: {
    maxWidth: '500px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    marginBottom: '15px',
  },
  label: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#475569',
  },
  input: {
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1.5px solid #cbd5e1',
    fontSize: '13.5px',
    outline: 'none',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 27, 76, 0.4)',
    backdropFilter: 'blur(4px)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modal: {
    backgroundColor: '#ffffff',
    borderRadius: '16px',
    padding: '30px',
    width: '100%',
    maxWidth: '550px',
    boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
  },
  modalForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
    marginTop: '20px',
  },
  grid2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '15px',
  },
  grid3: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    gap: '15px',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '20px',
  },
  cancelBtn: {
    backgroundColor: '#f1f5f9',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    color: '#475569',
    fontWeight: '600',
    cursor: 'pointer',
  },
  saveBtn: {
    backgroundColor: '#26a69a',
    color: '#ffffff',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '8px',
    fontWeight: '600',
    cursor: 'pointer',
  }
};
