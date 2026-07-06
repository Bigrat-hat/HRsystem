import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import StatCard from '../components/StatCard';
import { 
  Clock, Play, Square, Calendar, Plus, FileText, CheckSquare, Upload, ClipboardCheck, User, UserCheck
} from 'lucide-react';
import { API_BASE } from '../config';

export default function EmployeeDashboard({ user }) {
  const [attendance, setAttendance] = useState({ check_in: null, check_out: null, status: 'Absent' });
  const [history, setHistory] = useState([]);
  const [balances, setBalances] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [onboardingTasks, setOnboardingTasks] = useState([]);
  const [esignSignature, setEsignSignature] = useState('');
  
  // Forms
  const [leaveForm, setLeaveForm] = useState({ leave_type: 'sick', start_date: '', end_date: '', reason: '' });
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadDocType, setUploadDocType] = useState('ID Proof');

  const [activeTab, setActiveTab] = useState('attendance'); // attendance, leaves, payroll, onboarding, profile
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    if (path.includes('leaves')) {
      setActiveTab('leaves');
    } else if (path.includes('payslips')) {
      setActiveTab('payroll');
    } else if (path.includes('onboarding')) {
      setActiveTab('onboarding');
    } else if (path.includes('profile')) {
      setActiveTab('profile');
    } else {
      setActiveTab('attendance');
    }
  }, [location]);

  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem('token');

  const fetchEmployeeData = async () => {
    try {
      setLoading(true);
      
      // 1. Get today's attendance status
      const aRes = await fetch(`${API_BASE}/api/attendance/status`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const aData = await aRes.json();
      setAttendance(aData);

      // 2. Get attendance history
      const hRes = await fetch(`${API_BASE}/api/attendance/my-history`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const hData = await hRes.json();
      setHistory(hData);

      // 3. Get leave balances
      const bRes = await fetch(`${API_BASE}/api/leaves/balance`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const bData = await bRes.json();
      setBalances(bData);

      // 4. Get leave requests
      const lrRes = await fetch(`${API_BASE}/api/leaves/requests`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const lrData = await lrRes.json();
      setLeaves(lrData);

      // 5. Get payslips history
      const payRes = await fetch(`${API_BASE}/api/payroll/history`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const payData = await payRes.json();
      setPayslips(payData);

      // 6. Get onboarding tasks
      const oRes = await fetch(`${API_BASE}/api/onboarding/tasks`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const oData = await oRes.json();
      setOnboardingTasks(oData);

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployeeData();
  }, []);

  const handleCheckIn = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/attendance/check-in`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Check-in failed');
      
      alert(data.status === 'Late' ? "Checked in! (Late check-in alert triggered)" : "Checked in successfully!");
      fetchEmployeeData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCheckOut = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/attendance/check-out`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Check-out failed');
      
      alert(`Checked out successfully! Total hours: ${data.total_hours} hrs.`);
      fetchEmployeeData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/leaves/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(leaveForm)
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Leave application failed');

      alert("Leave request submitted! Overlapping checks passed successfully.");
      setLeaveForm({ leave_type: 'sick', start_date: '', end_date: '', reason: '' });
      fetchEmployeeData();
    } catch (err) {
      alert(err.message);
    }
  };

  const downloadPayslip = (payrollId) => {
    window.open(`${API_BASE}/api/payroll/download/${payrollId}?token=${token}`, '_blank');
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      alert("Please select a file to upload.");
      return;
    }

    const filename = selectedFile.name;
    const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase();
    if (!['.pdf', '.png', '.jpg', '.jpeg'].includes(ext)) {
      alert("Invalid format! Only PDF, JPG, and PNG files are allowed.");
      return;
    }

    const formData = new FormData();
    formData.append('doc_type', uploadDocType);
    formData.append('file', selectedFile);

    try {
      const res = await fetch(`${API_BASE}/api/onboarding/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Upload failed');
      
      alert("Document uploaded successfully! Task marked complete.");
      setSelectedFile(null);
      fetchEmployeeData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleEsign = async (e) => {
    e.preventDefault();
    if (!esignSignature) {
      alert("Please draw or type your electronic signature.");
      return;
    }

    const filename = selectedFile ? selectedFile.name : ""; // safeguard if accessed
    try {
      const res = await fetch(`${API_BASE}/api/onboarding/esign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          employee_id: user.id,
          signature: esignSignature
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Signature failed');

      alert("Offer letter electronically signed! Document archived.");
      setEsignSignature('');
      fetchEmployeeData();
    } catch (err) {
      alert(err.message);
    }
  };

  // Stats
  const daysPresent = history.filter(h => h.status === 'Present' || h.status === 'Late').length;
  const leaveBal = balances.find(b => b.leave_type === 'casual')?.remaining || 15;
  const pendingTasksCount = onboardingTasks.filter(t => t.status === 'Pending').length;
  const currentMonthPay = payslips.find(p => p.month === '2026-07')?.net_pay || (user.salary ? user.salary / 12 : 5000);

  // Calendar setup (July 2026 - 31 days, starts on Wednesday)
  const renderCalendar = () => {
    const totalDays = 31;
    const startOffset = 3; // Wednesday offset (Sun:0, Mon:1, Tue:2, Wed:3)
    const daysGrid = [];

    // Empty spaces before Wednesday
    for (let i = 0; i < startOffset; i++) {
      daysGrid.push(<div key={`empty-${i}`} style={styles.calDayEmpty}></div>);
    }

    // Days representation
    for (let day = 1; day <= totalDays; day++) {
      const dayStr = `2026-07-${day < 10 ? '0' + day : day}`;
      
      // Match status in history
      const record = history.find(h => h.date === dayStr);
      let dayStyle = styles.calDayNormal;
      let label = "Absent";

      if (record) {
        if (record.status === 'Present') {
          dayStyle = styles.calDayPresent;
          label = "Present";
        } else if (record.status === 'Late') {
          dayStyle = styles.calDayLate;
          label = "Late";
        } else if (record.status === 'Leave') {
          dayStyle = styles.calDayLeave;
          label = "Leave";
        }
      }

      daysGrid.push(
        <div key={day} style={dayStyle} title={`July ${day}, 2026: ${label}`}>
          <span>{day}</span>
        </div>
      );
    }

    return daysGrid;
  };

  return (
    <div style={styles.container}>
      {/* Welcome Title */}
      <div style={styles.header}>
        <h1 style={styles.title}>Hello, {user.first_name}!</h1>
        <p style={styles.subtitle}>Welcome back to your employee dashboard.</p>
      </div>

      {/* Stats row */}
      <div style={styles.statsRow}>
        <StatCard 
          label="Present (July)" 
          value={`${daysPresent} Days`} 
          change="5" 
          isPositive={true} 
          ringColor="#4caf50" 
          ringPercentage={Math.round((daysPresent / 22) * 100)} 
        />
        <StatCard 
          label="Casual Balance" 
          value={`${leaveBal} Days`} 
          change="-2" 
          isPositive={false} 
          ringColor="#1976d2" 
          ringPercentage={Math.round((leaveBal / 15) * 100)} 
        />
        <StatCard 
          label="Pending Tasks" 
          value={pendingTasksCount} 
          change="0" 
          isPositive={true} 
          ringColor="#ff9800" 
          ringPercentage={100 - Math.round((pendingTasksCount / (onboardingTasks.length || 1)) * 100)} 
        />
        <StatCard 
          label="Estimated Payout" 
          value={`₹${Math.round(currentMonthPay).toLocaleString()}`} 
          change="0" 
          isPositive={true} 
          ringColor="#e91e63" 
          ringPercentage={100} 
        />
      </div>

      {/* Main Grid */}
      <div style={styles.rowGrid}>
        
        {/* Attendance Check-in Card & Calendar */}
        <div style={styles.cardCol}>
          <div style={styles.checkInOutPanel}>
            <h4 style={styles.panelTitle}>Daily Attendance Terminal</h4>
            <div style={styles.timeConsole}>
              <Clock size={24} style={{ color: '#26a69a', marginRight: 10 }} />
              <div>
                <span style={styles.currentLabel}>Check-in State</span>
                <b style={styles.currentTime}>
                  {attendance.check_in ? `Checked-in at ${attendance.check_in}` : 'Not checked-in'}
                </b>
              </div>
            </div>

            <div style={styles.checkActions}>
              {!attendance.check_in ? (
                <button style={styles.checkInBtn} onClick={handleCheckIn}>
                  <Play size={16} style={{ marginRight: 6 }} /> Check In
                </button>
              ) : !attendance.check_out ? (
                <button style={styles.checkOutBtn} onClick={handleCheckOut}>
                  <Square size={16} style={{ marginRight: 6 }} /> Check Out
                </button>
              ) : (
                <div style={styles.checkedSuccess}>Attendance logged for today.</div>
              )}
            </div>
          </div>

          {/* Calendar grid */}
          <div style={styles.calendarCard}>
            <h4 style={styles.panelTitle}>July 2026 Attendance Calendar</h4>
            <div style={styles.calGridHeader}>
              <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
            </div>
            <div style={styles.calGrid}>
              {renderCalendar()}
            </div>
            
            <div style={styles.legendRow}>
              <div style={styles.legendItem}><div style={{ ...styles.legendDot, backgroundColor: '#e8f5e9' }}></div> Present</div>
              <div style={styles.legendItem}><div style={{ ...styles.legendDot, backgroundColor: '#fff3e0' }}></div> Late (after 10 AM)</div>
              <div style={styles.legendItem}><div style={{ ...styles.legendDot, backgroundColor: '#ffebee' }}></div> Absent</div>
            </div>
          </div>
        </div>

        {/* Recent Activity Feed & Balances */}
        <div style={styles.sidebarCol}>
          <h4 style={styles.panelTitle}>Recent Clock Logs</h4>
          <div style={styles.historyList}>
            {history.slice(0, 5).map(hist => (
              <div key={hist.id} style={styles.histItem}>
                <div style={styles.histDateBox}>
                  <b>{hist.date}</b>
                  <span>Status: {hist.status}</span>
                </div>
                <div style={styles.histTimeBox}>
                  <span>In: {hist.check_in || '-'}</span>
                  <span>Out: {hist.check_out || '-'}</span>
                </div>
              </div>
            ))}
          </div>

          <h4 style={{ ...styles.panelTitle, marginTop: '20px' }}>Leave Balances</h4>
          <div style={styles.balList}>
            {balances.map(b => (
              <div key={b.id} style={styles.balCard}>
                <span style={styles.balType}>{b.leave_type.toUpperCase()}</span>
                <b style={styles.balRemaining}>{b.remaining} / {b.total_allotted} left</b>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Operations Panel */}
      <div style={styles.workspaceCard}>
        <div style={styles.tabHeader}>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'attendance' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('attendance')}
          >
            <Clock size={16} style={{ marginRight: 6 }} />
            Clock logs
          </button>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'leaves' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('leaves')}
          >
            <Calendar size={16} style={{ marginRight: 6 }} />
            Apply Leave
          </button>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'payroll' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('payroll')}
          >
            <FileText size={16} style={{ marginRight: 6 }} />
            My Payslips
          </button>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'onboarding' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('onboarding')}
          >
            <ClipboardCheck size={16} style={{ marginRight: 6 }} />
            Onboarding Tasks
          </button>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'profile' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('profile')}
          >
            <User size={16} style={{ marginRight: 6 }} />
            My Profile
          </button>
        </div>

        <div style={styles.tabContent}>
          
          {/* Clock History */}
          {activeTab === 'attendance' && (
            <div>
              <h3>Clock Logs Ledger</h3>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.thRow}>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Check-In</th>
                    <th style={styles.th}>Check-Out</th>
                    <th style={styles.th}>Hours Worked</th>
                    <th style={styles.th}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(h => (
                    <tr key={h.id} style={styles.tr}>
                      <td style={styles.td}><b>{h.date}</b></td>
                      <td style={styles.td}>{h.check_in || '-'}</td>
                      <td style={styles.td}>{h.check_out || '-'}</td>
                      <td style={styles.td}>{h.total_hours || 0} hrs</td>
                      <td style={styles.td}>
                        <span style={{
                          ...styles.statusBadge,
                          backgroundColor: h.status === 'Present' ? '#e8f5e9' : 
                                           h.status === 'Late' ? '#fff3e0' : '#ffebee',
                          color: h.status === 'Present' ? '#4caf50' : 
                                 h.status === 'Late' ? '#ff9800' : '#f44336'
                        }}>{h.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Leave Applying */}
          {activeTab === 'leaves' && (
            <div style={styles.rowForm}>
              <div style={styles.formCol}>
                <h3>Apply for Leave</h3>
                <form onSubmit={handleApplyLeave} style={styles.form}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Leave Category</label>
                    <select
                      value={leaveForm.leave_type}
                      onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
                      style={styles.input}
                    >
                      <option value="sick">Sick Leave</option>
                      <option value="casual">Casual Leave</option>
                      <option value="paid">Paid Leave</option>
                      <option value="unpaid">Unpaid Leave</option>
                    </select>
                  </div>
                  <div style={styles.grid2}>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Start Date</label>
                      <input 
                        type="date" 
                        value={leaveForm.start_date}
                        onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                        required 
                        style={styles.input} 
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>End Date</label>
                      <input 
                        type="date" 
                        value={leaveForm.end_date}
                        onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                        required 
                        style={styles.input} 
                      />
                    </div>
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Reason for Request</label>
                    <textarea 
                      value={leaveForm.reason}
                      onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                      required 
                      style={styles.textarea}
                      placeholder="Specify reason for leave..."
                    />
                  </div>
                  <button type="submit" style={styles.saveBtn}>
                    Submit Leave Application
                  </button>
                </form>
              </div>

              <div style={styles.historyCol}>
                <h3>My Leave Requests</h3>
                <div style={styles.leaveHistoryList}>
                  {leaves.map(req => (
                    <div key={req.id} style={styles.leaveHistCard}>
                      <div>
                        <b>{req.leave_type.toUpperCase()}</b> ({req.start_date} to {req.end_date})
                        <div style={styles.leaveReasonText}>Reason: {req.reason}</div>
                      </div>
                      <span style={{
                        ...styles.statusBadge,
                        backgroundColor: req.status === 'Approved' ? '#e8f5e9' : 
                                         req.status === 'Rejected' ? '#ffebee' : '#f1f5f9',
                        color: req.status === 'Approved' ? '#4caf50' : 
                               req.status === 'Rejected' ? '#c62828' : '#64748b'
                      }}>{req.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Payslips Download */}
          {activeTab === 'payroll' && (
            <div>
              <h3>My Monthly Payslips</h3>
              <p style={{ color: '#94a3b8', fontSize: '13px', marginBottom: '20px' }}>
                Secure vault access. Download computer-generated PDF payslips.
              </p>
              
              <div style={styles.payslipList}>
                {payslips.map(pay => (
                  <div key={pay.id} style={styles.payslipCard}>
                    <div>
                      <b style={{ fontSize: '15px' }}>{pay.month}</b>
                      <div style={styles.paySub}>Net Take-Home: <b>₹{pay.net_pay.toLocaleString()}</b></div>
                    </div>
                    <button style={styles.downloadBtn} onClick={() => downloadPayslip(pay.id)}>
                      Download PDF Payslip
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Onboarding Checklist progress tracker */}
          {activeTab === 'onboarding' && (
            <div style={styles.rowForm}>
              <div style={styles.formCol}>
                <h3>Onboarding Verification Check</h3>
                
                {/* Onboarding progress bar */}
                <div style={styles.onboardProgressSection}>
                  <div style={styles.onboardProgressLabel}>
                    <UserCheck size={16} style={{ color: '#26a69a' }} />
                    <span>General Checklist Completion</span>
                  </div>
                  <div style={styles.barBg}>
                    <div style={{ ...styles.barFill, width: `${(onboardingTasks.filter(t => t.status === 'Completed').length / (onboardingTasks.length || 1)) * 100}%` }}></div>
                  </div>
                </div>

                <div style={styles.checkTasksList}>
                  {onboardingTasks.map(t => (
                    <div key={t.id} style={styles.checkTaskCard}>
                      <span style={styles.taskName}>{t.task_name}</span>
                      <span style={{
                        ...styles.statusBadge,
                        backgroundColor: t.status === 'Completed' ? '#e8f5e9' : '#fff3e0',
                        color: t.status === 'Completed' ? '#4caf50' : '#ff9800'
                      }}>{t.status}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={styles.actionCol}>
                {/* Document Upload section */}
                <div style={styles.actionCard}>
                  <h4>Submit Onboarding Files</h4>
                  <form onSubmit={handleUploadDocument} style={styles.form}>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Document Type</label>
                      <select 
                        value={uploadDocType} 
                        onChange={(e) => setUploadDocType(e.target.value)}
                        style={styles.input}
                      >
                        <option value="ID Proof">ID Proof</option>
                        <option value="Bank Details">Bank Details</option>
                      </select>
                    </div>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Select PDF/JPG/PNG only</label>
                      <input 
                        type="file" 
                        onChange={(e) => setSelectedFile(e.target.files[0])}
                        style={styles.input} 
                      />
                    </div>
                    <button type="submit" style={styles.saveBtn}>Upload Document</button>
                  </form>
                </div>

                {/* E-sign section */}
                <div style={{ ...styles.actionCard, marginTop: '20px' }}>
                  <h4>E-Sign Offer Letter</h4>
                  <form onSubmit={handleEsign} style={styles.form}>
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Type Signature (Draw / Name)</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Jane Smith" 
                        value={esignSignature}
                        onChange={(e) => setEsignSignature(e.target.value)}
                        style={styles.input} 
                      />
                    </div>
                    <button type="submit" style={styles.saveBtn}>Sign Offer Letter</button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* Profile details */}
          {activeTab === 'profile' && (
            <div style={styles.profileSection}>
              <h3>My Profile Account</h3>
              <div style={styles.profileDetailsGrid}>
                <div style={styles.profileGroup}>
                  <span style={styles.profileLabel}>Full Name</span>
                  <b style={styles.profileVal}>{user.first_name} {user.last_name || ''}</b>
                </div>
                <div style={styles.profileGroup}>
                  <span style={styles.profileLabel}>Role / Designation</span>
                  <b style={styles.profileVal}>{user.role}</b>
                </div>
                <div style={styles.profileGroup}>
                  <span style={styles.profileLabel}>Department</span>
                  <b style={styles.profileVal}>{user.department || '-'}</b>
                </div>
                <div style={styles.profileGroup}>
                  <span style={styles.profileLabel}>Email Address</span>
                  <b style={styles.profileVal}>{user.email}</b>
                </div>
                <div style={styles.profileGroup}>
                  <span style={styles.profileLabel}>Join Date</span>
                  <b style={styles.profileVal}>{user.join_date || '-'}</b>
                </div>
                <div style={styles.profileGroup}>
                  <span style={styles.profileLabel}>Current Base Salary</span>
                  <b style={styles.profileVal}>₹{(user.salary || 0).toLocaleString()} / yr</b>
                </div>
              </div>
            </div>
          )}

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
    flex: 1.5,
    minWidth: '320px',
  },
  sidebarCol: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    flex: 0.9,
    minWidth: '280px',
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
  },
  checkInOutPanel: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '20px 24px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
    flexWrap: 'wrap',
    gap: '15px',
  },
  panelTitle: {
    fontSize: '14px',
    fontWeight: '700',
    color: '#0f1b4c',
    textTransform: 'uppercase',
  },
  timeConsole: {
    display: 'flex',
    alignItems: 'center',
  },
  currentLabel: {
    display: 'block',
    fontSize: '11px',
    color: '#94a3b8',
    textTransform: 'uppercase',
  },
  currentTime: {
    fontSize: '15px',
    color: '#0f1b4c',
  },
  checkActions: {
    display: 'flex',
    gap: '10px',
  },
  checkInBtn: {
    backgroundColor: '#26a69a',
    color: '#ffffff',
    border: 'none',
    padding: '10px 18px',
    borderRadius: '8px',
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
  },
  checkOutBtn: {
    backgroundColor: '#ff9800',
    color: '#ffffff',
    border: 'none',
    padding: '10px 18px',
    borderRadius: '8px',
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
  },
  checkedSuccess: {
    color: '#4caf50',
    fontWeight: '600',
    fontSize: '13px',
  },
  calendarCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
  },
  calGridHeader: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    textAlign: 'center',
    fontWeight: '700',
    color: '#64748b',
    marginTop: '15px',
    marginBottom: '10px',
    fontSize: '12px',
  },
  calGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr)',
    gap: '8px',
  },
  calDayEmpty: {
    height: '36px',
  },
  calDayNormal: {
    height: '36px',
    backgroundColor: '#f1f5f9',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#64748b',
    fontWeight: '500',
    fontSize: '12px',
  },
  calDayPresent: {
    height: '36px',
    backgroundColor: '#e8f5e9',
    color: '#2e7d32',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '700',
    fontSize: '12px',
    border: '1.5px solid #a5d6a7',
  },
  calDayLate: {
    height: '36px',
    backgroundColor: '#fff3e0',
    color: '#ef6c00',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '700',
    fontSize: '12px',
    border: '1.5px solid #ffe0b2',
  },
  calDayLeave: {
    height: '36px',
    backgroundColor: '#f3e5f5',
    color: '#6a1b9a',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '700',
    fontSize: '12px',
    border: '1.5px solid #e1bee7',
  },
  legendRow: {
    display: 'flex',
    gap: '15px',
    marginTop: '15px',
    fontSize: '11px',
    justifyContent: 'center',
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    color: '#64748b',
  },
  legendDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
  },
  historyList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    maxHeight: '180px',
    overflowY: 'auto',
  },
  histItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 12px',
    backgroundColor: '#f8fafc',
    borderRadius: '6px',
    border: '1px solid #f1f5f9',
    fontSize: '12px',
  },
  histDateBox: {
    display: 'flex',
    flexDirection: 'column',
  },
  histTimeBox: {
    display: 'flex',
    flexDirection: 'column',
    textAlign: 'right',
    color: '#64748b',
  },
  balList: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
  },
  balCard: {
    padding: '10px',
    border: '1.5px solid #e2e8f0',
    borderRadius: '8px',
    backgroundColor: '#f8fafc',
  },
  balType: {
    fontSize: '10px',
    color: '#94a3b8',
    display: 'block',
    fontWeight: '700',
  },
  balRemaining: {
    fontSize: '12.5px',
    color: '#0f1b4c',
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
  statusBadge: {
    padding: '3px 8px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: '700',
  },
  rowForm: {
    display: 'flex',
    gap: '30px',
    flexWrap: 'wrap',
  },
  formCol: {
    flex: 1.2,
    minWidth: '280px',
  },
  historyCol: {
    flex: 1,
    minWidth: '280px',
    borderLeft: '1px solid #e2e8f0',
    paddingLeft: '20px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
    marginTop: '15px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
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
  textarea: {
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1.5px solid #cbd5e1',
    fontSize: '13.5px',
    outline: 'none',
    minHeight: '80px',
    resize: 'vertical',
  },
  saveBtn: {
    backgroundColor: '#26a69a',
    color: '#ffffff',
    border: 'none',
    padding: '12px 20px',
    borderRadius: '8px',
    fontWeight: '600',
    cursor: 'pointer',
    marginTop: '10px',
  },
  leaveHistoryList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    marginTop: '15px',
  },
  leaveHistCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    fontSize: '12.5px',
  },
  leaveReasonText: {
    fontSize: '11px',
    color: '#94a3b8',
    marginTop: '2px',
  },
  payslipList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  payslipCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px',
    border: '1.5px solid #e2e8f0',
    borderRadius: '8px',
    backgroundColor: '#f8fafc',
  },
  paySub: {
    fontSize: '12.5px',
    color: '#64748b',
    marginTop: '3px',
  },
  downloadBtn: {
    backgroundColor: '#f0f4ff',
    border: '1px solid #1976d2',
    color: '#1976d2',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '12.5px',
    fontWeight: '600',
  },
  onboardProgressSection: {
    marginBottom: '20px',
  },
  onboardProgressLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontWeight: '600',
    fontSize: '13px',
    marginBottom: '8px',
  },
  barBg: {
    width: '100%',
    height: '6px',
    backgroundColor: '#e2e8f0',
    borderRadius: '3px',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#26a69a',
  },
  checkTasksList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  checkTaskCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 12px',
    border: '1px solid #e2e8f0',
    borderRadius: '6px',
  },
  taskName: {
    fontSize: '12.5px',
    color: '#334155',
  },
  actionCol: {
    flex: 0.9,
    minWidth: '240px',
  },
  actionCard: {
    padding: '15px 20px',
    border: '1.5px solid #e2e8f0',
    borderRadius: '8px',
    backgroundColor: '#f8fafc',
  },
  profileSection: {
    maxWidth: '600px',
  },
  profileDetailsGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '20px',
    marginTop: '20px',
  },
  profileGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  profileLabel: {
    fontSize: '11px',
    color: '#94a3b8',
    textTransform: 'uppercase',
  },
  profileVal: {
    fontSize: '14.5px',
    color: '#0f1b4c',
  },
  grid2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '15px',
  }
};
