import React, { useState, useEffect } from 'react';
import StatCard from '../components/StatCard';
import BarChart from '../components/Charts/BarChart';
import { 
  Users, CheckCircle2, XCircle, AlertCircle, Play, Send, Calendar, Clock
} from 'lucide-react';
import { API_BASE, WS_BASE } from '../config';

export default function ManagerDashboard({ user }) {
  const [teamMembers, setTeamMembers] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [taskInput, setTaskInput] = useState({ title: '', assigned_to: '' });
  const [responseComment, setResponseComment] = useState({});
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem('token');

  const fetchTeamData = async () => {
    try {
      setLoading(true);
      // Fetch live team statuses
      const tRes = await fetch(`${API_BASE}/api/attendance/team-live`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const tData = await tRes.json();
      setTeamMembers(tData);

      // Fetch leave requests
      const lRes = await fetch(`${API_BASE}/api/leaves/requests`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const lData = await lRes.json();
      setLeaveRequests(lData.filter(req => req.status === 'Pending'));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeamData();
    
    // Set up mock tasks
    setTasks([
      { id: 1, title: "Review frontend login styling", assignee: "Jane Smith", status: "In Progress" },
      { id: 2, title: "Configure production SQLite seed", assignee: "Jane Smith", status: "Pending" }
    ]);
  }, []);

  // WebSocket Live Connection for real-time Active/Idle/Offline states
  useEffect(() => {
    if (!user) return;
    
    const ws = new WebSocket(`${WS_BASE}/api/attendance/ws/${user.id}`);
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'status_update') {
        const statuses = data.statuses; // user_id -> status
        
        // Map these real-time statuses to our team members
        setTeamMembers(prev => prev.map(member => {
          const wsStatus = statuses[member.id];
          if (wsStatus) {
            return { ...member, status: wsStatus };
          }
          return member;
        }));
      }
    };

    ws.onopen = () => {
      console.log("WebSocket connected successfully for live status monitoring.");
    };

    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
    };

    return () => {
      ws.close();
    };
  }, [user]);

  const handleRespondLeave = async (reqId, status) => {
    const comment = responseComment[reqId] || "";
    try {
      const res = await fetch(`${API_BASE}/api/leaves/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          request_id: reqId,
          status,
          comment
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Approval failed');

      alert(`Leave request ${status.toLowerCase()} successfully.`);
      fetchTeamData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCreateTask = (e) => {
    e.preventDefault();
    if (!taskInput.title || !taskInput.assigned_to) {
      alert("Please enter a task description and assign it.");
      return;
    }

    const newT = {
      id: Date.now(),
      title: taskInput.title,
      assignee: taskInput.assigned_to,
      status: "Pending"
    };

    setTasks([...tasks, newT]);
    setTaskInput({ title: '', assigned_to: '' });
    alert("Task assigned successfully to team member!");
  };

  // Stats calculation
  const totalTeam = teamMembers.length;
  const presentCount = teamMembers.filter(m => m.attendance_status !== 'Absent' && m.attendance_status !== '-').length;
  const leaveCount = leaveRequests.length;
  const pendingApprovalsCount = leaveRequests.length;

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>Hello, {user.first_name}!</h1>
        <p style={styles.subtitle}>Manager Workspace — Monitor live team availability via WebSockets.</p>
      </div>

      {/* Stats */}
      <div style={styles.statsRow}>
        <StatCard 
          label="Team Members" 
          value={totalTeam} 
          change="0" 
          isPositive={true} 
          ringColor="#1976d2" 
          ringPercentage={100} 
        />
        <StatCard 
          label="Present Today" 
          value={presentCount} 
          change="20" 
          isPositive={true} 
          ringColor="#4caf50" 
          ringPercentage={Math.round((presentCount / (totalTeam || 1)) * 100)} 
        />
        <StatCard 
          label="On Leave Today" 
          value={0} 
          change="-50" 
          isPositive={false} 
          ringColor="#ff9800" 
          ringPercentage={0} 
        />
        <StatCard 
          label="Pending Approvals" 
          value={pendingApprovalsCount} 
          change="10" 
          isPositive={false} 
          ringColor="#e91e63" 
          ringPercentage={pendingApprovalsCount > 0 ? 30 : 0} 
        />
      </div>

      {/* Main Row */}
      <div style={styles.rowGrid}>
        
        {/* Live Team Availability Status Table */}
        <div style={styles.cardCol}>
          <div style={styles.cardHeader}>
            <div style={styles.indicatorPulse}></div>
            <h4 style={styles.cardTitle}>Live Team Availability (WebSocket Feed)</h4>
          </div>
          
          {loading ? <p>Connecting to status stream...</p> : (
            <table style={styles.table}>
              <thead>
                <tr style={styles.thRow}>
                  <th style={styles.th}>Name</th>
                  <th style={styles.th}>Activity Status</th>
                  <th style={styles.th}>Check-In Time</th>
                  <th style={styles.th}>Hours Logged</th>
                </tr>
              </thead>
              <tbody>
                {teamMembers.map(m => (
                  <tr key={m.id} style={styles.tr}>
                    <td style={styles.td}>
                      <b>{m.first_name} {m.last_name}</b>
                      <span style={styles.subtext}>{m.email}</span>
                    </td>
                    <td style={styles.td}>
                      <div style={styles.statusCell}>
                        <div style={{
                          ...styles.statusDot,
                          backgroundColor: m.status === 'active' ? '#4caf50' : 
                                           m.status === 'idle' ? '#ff9800' : '#f44336'
                        }}></div>
                        <span style={{ textTransform: 'capitalize', fontWeight: '600' }}>{m.status}</span>
                      </div>
                    </td>
                    <td style={styles.td}>{m.check_in || '-'}</td>
                    <td style={styles.td}>{m.hours_worked || 0} hrs</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Leave Requests Approvals */}
        <div style={styles.sidebarCol}>
          <h4 style={styles.cardTitle}>Pending Leave Approvals</h4>
          <div style={styles.leaveList}>
            {leaveRequests.length === 0 ? (
              <div style={styles.emptyBox}>No pending leave requests.</div>
            ) : (
              leaveRequests.map(req => (
                <div key={req.id} style={styles.leaveCard}>
                  <div style={styles.leaveHeader}>
                    <b>{req.first_name} {req.last_name}</b>
                    <span style={styles.leaveTypeBadge}>{req.leave_type}</span>
                  </div>
                  <div style={styles.leaveDates}>
                    <Calendar size={12} style={{ marginRight: 4 }} />
                    {req.start_date} to {req.end_date}
                  </div>
                  <p style={styles.leaveReason}>"{req.reason}"</p>
                  
                  <input 
                    type="text" 
                    placeholder="Add comment..." 
                    value={responseComment[req.id] || ""}
                    onChange={(e) => setResponseComment({ ...responseComment, [req.id]: e.target.value })}
                    style={styles.commentInput}
                  />

                  <div style={styles.leaveActions}>
                    <button style={styles.rejectBtn} onClick={() => handleRespondLeave(req.id, 'Rejected')}>
                      <XCircle size={14} style={{ marginRight: 4 }} /> Reject
                    </button>
                    <button style={styles.approveBtn} onClick={() => handleRespondLeave(req.id, 'Approved')}>
                      <CheckCircle2 size={14} style={{ marginRight: 4 }} /> Approve
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* Task Assigner & Weekly Attendance Row */}
      <div style={styles.rowGrid}>
        
        {/* Task Assigner Card */}
        <div style={styles.taskCard}>
          <h4 style={styles.cardTitle}>Assign Team Tasks</h4>
          
          <form onSubmit={handleCreateTask} style={styles.taskForm}>
            <input 
              type="text" 
              placeholder="Task description e.g. Implement WebSocket listener" 
              value={taskInput.title}
              onChange={(e) => setTaskInput({ ...taskInput, title: e.target.value })}
              style={styles.taskInput}
              required
            />
            <select
              value={taskInput.assigned_to}
              onChange={(e) => setTaskInput({ ...taskInput, assigned_to: e.target.value })}
              style={styles.selectInput}
              required
            >
              <option value="">Assign To...</option>
              {teamMembers.map(m => (
                <option key={m.id} value={`${m.first_name} ${m.last_name}`}>
                  {m.first_name} {m.last_name}
                </option>
              ))}
            </select>
            <button type="submit" style={styles.assignBtn}>
              <Send size={14} />
            </button>
          </form>

          <div style={styles.taskList}>
            {tasks.map(t => (
              <div key={t.id} style={styles.taskItem}>
                <div>
                  <span style={styles.taskTitle}>{t.title}</span>
                  <span style={styles.taskAssignee}>Assigned to: <b>{t.assignee}</b></span>
                </div>
                <span style={{
                  ...styles.statusBadge,
                  backgroundColor: t.status === 'Completed' ? '#e8f5e9' : '#fff3e0',
                  color: t.status === 'Completed' ? '#4caf50' : '#ff9800'
                }}>
                  {t.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Team Attendance Chart */}
        <div style={styles.chartCard}>
          <h4 style={styles.cardTitle}>Team Weekly Presence</h4>
          <BarChart data={[
            { month: 'Mon', value: 3 },
            { month: 'Tue', value: 3 },
            { month: 'Wed', value: 4 },
            { month: 'Thu', value: 3 },
            { month: 'Fri', value: 2 },
          ]} />
        </div>

      </div>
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
  rowGrid: {
    display: 'flex',
    gap: '20px',
    flexWrap: 'wrap',
    marginBottom: '30px',
  },
  cardCol: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    flex: 1.6,
    minWidth: '320px',
  },
  sidebarCol: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    flex: 0.9,
    minWidth: '280px',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '20px',
  },
  indicatorPulse: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    backgroundColor: '#26a69a',
    boxShadow: '0 0 8px #26a69a',
    animation: 'pulse 1.5s infinite',
  },
  cardTitle: {
    fontSize: '14px',
    fontWeight: '700',
    color: '#0f1b4c',
    textTransform: 'uppercase',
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
    padding: '10px 12px',
    color: '#475569',
    fontWeight: '600',
    fontSize: '13px',
  },
  tr: {
    borderBottom: '1px solid #f1f5f9',
  },
  td: {
    padding: '12px 12px',
    color: '#334155',
    fontSize: '13px',
  },
  subtext: {
    display: 'block',
    fontSize: '11px',
    color: '#94a3b8',
  },
  statusCell: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  statusDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
  },
  leaveList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    marginTop: '15px',
  },
  emptyBox: {
    padding: '20px',
    textAlign: 'center',
    color: '#94a3b8',
    fontSize: '13px',
    border: '1.5px dashed #cbd5e1',
    borderRadius: '8px',
  },
  leaveCard: {
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '12px',
    backgroundColor: '#f8fafc',
  },
  leaveHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '6px',
    fontSize: '13px',
  },
  leaveTypeBadge: {
    backgroundColor: '#e0f5f5',
    color: '#26a69a',
    padding: '2px 6px',
    borderRadius: '4px',
    fontSize: '10px',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  leaveDates: {
    display: 'flex',
    alignItems: 'center',
    fontSize: '11px',
    color: '#64748b',
    marginBottom: '6px',
  },
  leaveReason: {
    fontSize: '12px',
    color: '#546e7a',
    fontStyle: 'italic',
    marginBottom: '10px',
  },
  commentInput: {
    width: '100%',
    padding: '6px 10px',
    fontSize: '12px',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    marginBottom: '8px',
    outline: 'none',
  },
  leaveActions: {
    display: 'flex',
    gap: '8px',
  },
  rejectBtn: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffebee',
    border: 'none',
    color: '#c62828',
    padding: '6px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  approveBtn: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8f5e9',
    border: 'none',
    color: '#2e7d32',
    padding: '6px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  taskCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    flex: 1.1,
    minWidth: '280px',
  },
  chartCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    flex: 1.4,
    minWidth: '320px',
  },
  taskForm: {
    display: 'flex',
    gap: '8px',
    marginTop: '15px',
    marginBottom: '15px',
  },
  taskInput: {
    flex: 2,
    padding: '8px 12px',
    borderRadius: '6px',
    border: '1.5px solid #cbd5e1',
    fontSize: '13px',
    outline: 'none',
  },
  selectInput: {
    flex: 1,
    padding: '8px',
    borderRadius: '6px',
    border: '1.5px solid #cbd5e1',
    fontSize: '13px',
    outline: 'none',
  },
  assignBtn: {
    backgroundColor: '#26a69a',
    color: '#ffffff',
    border: 'none',
    borderRadius: '6px',
    padding: '8px 12px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    maxHeight: '180px',
    overflowY: 'auto',
  },
  taskItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px',
    border: '1px solid #f1f5f9',
    borderRadius: '6px',
    backgroundColor: '#f8fafc',
  },
  taskTitle: {
    fontSize: '12.5px',
    color: '#334155',
    display: 'block',
  },
  taskAssignee: {
    fontSize: '10.5px',
    color: '#94a3b8',
    marginTop: '2px',
  },
  statusBadge: {
    fontSize: '10px',
    fontWeight: '700',
    padding: '2px 6px',
    borderRadius: '4px',
  }
};
