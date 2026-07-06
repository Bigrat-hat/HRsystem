import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import StatCard from '../components/StatCard';
import BarChart from '../components/Charts/BarChart';
import DonutChart from '../components/Charts/DonutChart';
import { 
  Users, UserPlus, Clipboard, CreditCard, Award, FileText, CheckCircle2, AlertCircle 
} from 'lucide-react';
import { API_BASE } from '../config';

export default function HRAdminDashboard({ user }) {
  const [employees, setEmployees] = useState([]);
  const [payrollHistory, setPayrollHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('onboarding'); // onboarding, payroll, documents, profiles
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    if (path.includes('employees')) {
      setActiveTab('profiles');
    } else if (path.includes('payroll')) {
      setActiveTab('payroll');
    } else if (path.includes('performance') || path.includes('documents')) {
      setActiveTab('documents');
    } else {
      setActiveTab('onboarding');
    }
  }, [location]);
  
  // Payroll Runner Form
  const [payrollForm, setPayrollForm] = useState({
    employee_id: '',
    month: '2026-07',
    bonus: 0,
    deductions: 0
  });

  // Profile Form
  const [profileForm, setProfileForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: 'admin123',
    role: 'Employee',
    department: 'Engineering',
    manager_id: 3,
    salary: 60000
  });

  // Document Upload Form
  const [selectedDocFile, setSelectedDocFile] = useState(null);
  const [docEmployeeId, setDocEmployeeId] = useState('');
  const [docType, setDocType] = useState('ID Proof');

  const token = localStorage.getItem('token');

  const fetchData = async () => {
    try {
      setLoading(true);
      // Fetch users
      const uRes = await fetch(`${API_BASE}/api/auth/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const uData = await uRes.json();
      setEmployees(uData);

      // Fetch payroll history
      const pRes = await fetch(`${API_BASE}/api/payroll/history`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const pData = await pRes.json();
      setPayrollHistory(pData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/auth/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(profileForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Creation failed');
      
      alert(`Profile created successfully!\nCredentials sent to ${profileForm.email}.`);
      setProfileForm({
        first_name: '',
        last_name: '',
        email: '',
        password: 'admin123',
        role: 'Employee',
        department: 'Engineering',
        manager_id: 3,
        salary: 60000
      });
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRunPayroll = async (e) => {
    e.preventDefault();
    if (!payrollForm.employee_id) {
      alert("Please select an employee");
      return;
    }
    
    try {
      const res = await fetch(`${API_BASE}/api/payroll/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          employee_id: parseInt(payrollForm.employee_id),
          month: payrollForm.month,
          bonus: parseFloat(payrollForm.bonus),
          deductions: parseFloat(payrollForm.deductions)
        })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Payroll generation failed');
      
      alert(`Payroll run successfully! Net pay: ₹${data.net_pay.toFixed(2)}\nPayslip PDF generated and emailed.`);
      setPayrollForm({
        employee_id: '',
        month: '2026-07',
        bonus: 0,
        deductions: 0
      });
      fetchData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDocUpload = async (e) => {
    e.preventDefault();
    if (!selectedDocFile || !docEmployeeId) {
      alert("Please select both a file and an employee.");
      return;
    }

    // Frontend extension check
    const filename = selectedDocFile.name;
    const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase();
    if (!['.pdf', '.png', '.jpg', '.jpeg'].includes(ext)) {
      alert("Only PDF, JPG, and PNG files are allowed!");
      return;
    }

    const formDataObj = new FormData();
    formDataObj.append('doc_type', docType);
    formDataObj.append('employee_id', parseInt(docEmployeeId));
    formDataObj.append('file', selectedDocFile);

    try {
      const res = await fetch(`${API_BASE}/api/onboarding/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formDataObj
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Upload failed');

      alert("Document uploaded and saved successfully!");
      setSelectedDocFile(null);
      setDocEmployeeId('');
    } catch (err) {
      alert(err.message);
    }
  };

  const downloadPayslipFile = (payrollId) => {
    window.open(`${API_BASE}/api/payroll/download/${payrollId}?token=${token}`, '_blank');
  };

  // Stats
  const totalCount = employees.length;
  const newThisMonth = employees.filter(e => {
    if (!e.join_date) return false;
    const date = new Date(e.join_date);
    const now = new Date();
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  }).length + 1; // plus mock onboarding
  
  const totalSalaries = employees.reduce((sum, e) => sum + (e.salary || 0), 0);
  const avgSalary = totalCount > 0 ? Math.round(totalSalaries / totalCount) : 0;
  const currentMonthPayroll = payrollHistory
    .filter(p => p.month === '2026-07')
    .reduce((sum, p) => sum + p.net_pay, 0);

  // Department salaries for Bar chart
  const deptSal = {};
  employees.forEach(e => {
    if (e.department) {
      deptSal[e.department] = (deptSal[e.department] || 0) + (e.salary || 0);
    }
  });

  const salaryChartData = Object.keys(deptSal).map(dept => ({
    month: dept.substring(0, 5),
    value: Math.round(deptSal[dept] / 1000)
  }));

  // Structure donut
  const deptCounts = {};
  employees.forEach(e => {
    if (e.department) {
      deptCounts[e.department] = (deptCounts[e.department] || 0) + 1;
    }
  });
  
  const donutColors = ['#1976d2', '#42a5f5', '#90caf9', '#e3f2fd'];
  const employeeStructureData = Object.keys(deptCounts).map((dept, index) => ({
    label: dept,
    value: deptCounts[dept],
    color: donutColors[index % donutColors.length]
  }));

  // Mock employee performance badge array
  const performances = [
    { name: "Jane Smith", role: "Frontend Engineer", performance: "GOOD" },
    { name: "John Doe", role: "Team Lead", performance: "AVERAGE" },
    { name: "Sarah Connor", role: "HR Generalist", performance: "GOOD" },
    { name: "Aditya Sharma", role: "Director", performance: "GOOD" }
  ];

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>Hello, {user.first_name}!</h1>
        <p style={styles.subtitle}>HR Operations dashboard — Run payroll, manage onboarding, and files.</p>
      </div>

      {/* Stats */}
      <div style={styles.statsRow}>
        <StatCard 
          label="New Employees" 
          value={newThisMonth} 
          change="30" 
          isPositive={true} 
          ringColor="#1976d2" 
          ringPercentage={60} 
        />
        <StatCard 
          label="Total Employees" 
          value={totalCount} 
          change="10" 
          isPositive={true} 
          ringColor="#ff9800" 
          ringPercentage={80} 
        />
        <StatCard 
          label="Current Payout" 
          value={`₹${currentMonthPayroll.toLocaleString()}`} 
          change="12" 
          isPositive={true} 
          ringColor="#4caf50" 
          ringPercentage={95} 
        />
        <StatCard 
          label="Average Salary" 
          value={`₹${(avgSalary/1000).toFixed(1)}k`} 
          change="2.4" 
          isPositive={true} 
          ringColor="#e91e63" 
          ringPercentage={70} 
        />
      </div>

      {/* Row 1: Charts */}
      <div style={styles.chartsRow}>
        <BarChart data={salaryChartData.length > 0 ? salaryChartData : undefined} />
        <DonutChart 
          title="Income Breakdown" 
          data={employeeStructureData} 
          totalLabel="Employees" 
        />
      </div>

      {/* Row 2: Structure & Performance Table */}
      <div style={styles.doubleRow}>
        <DonutChart 
          title="Employee Structure" 
          data={employeeStructureData} 
          totalLabel="Total Depts" 
        />
        
        {/* Performance table card */}
        <div style={styles.tableCard}>
          <h4 style={styles.tableTitle}>Employee Performance</h4>
          <table style={styles.table}>
            <thead>
              <tr style={styles.thRow}>
                <th style={styles.th}>Name</th>
                <th style={styles.th}>Designation</th>
                <th style={styles.th}>Performance</th>
              </tr>
            </thead>
            <tbody>
              {performances.map((p, idx) => (
                <tr key={idx} style={styles.tr}>
                  <td style={styles.td}><b>{p.name}</b></td>
                  <td style={styles.td}>{p.role}</td>
                  <td style={styles.td}>
                    <span style={{
                      ...styles.badge,
                      backgroundColor: p.performance === 'GOOD' ? '#e8f5e9' : 
                                       p.performance === 'AVERAGE' ? '#fff3e0' : '#ffebee',
                      color: p.performance === 'GOOD' ? '#4caf50' : 
                             p.performance === 'AVERAGE' ? '#ff9800' : '#f44336'
                    }}>
                      {p.performance}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* HR Operations Workspace */}
      <div style={styles.workspaceCard}>
        <div style={styles.tabHeader}>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'onboarding' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('onboarding')}
          >
            <Clipboard size={16} style={{ marginRight: 6 }} />
            Onboarding Lists
          </button>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'payroll' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('payroll')}
          >
            <CreditCard size={16} style={{ marginRight: 6 }} />
            Run Payroll
          </button>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'documents' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('documents')}
          >
            <FileText size={16} style={{ marginRight: 6 }} />
            Documents Upload
          </button>
          <button 
            style={{ ...styles.tabBtn, ...(activeTab === 'profiles' ? styles.activeTabBtn : {}) }}
            onClick={() => setActiveTab('profiles')}
          >
            <UserPlus size={16} style={{ marginRight: 6 }} />
            Create Profile
          </button>
        </div>

        <div style={styles.tabContent}>
          
          {/* Onboarding Checklist progress tracker */}
          {activeTab === 'onboarding' && (
            <div>
              <h3>Employee Onboarding Progress Tracker</h3>
              <p style={{ color: '#94a3b8', fontSize: '13px', marginBottom: '20px' }}>
                Onboarding lists and status check verification.
              </p>
              
              <div style={styles.checklistList}>
                {employees.filter(e => e.role === 'Employee').map(emp => (
                  <div key={emp.id} style={styles.checkItemCard}>
                    <div style={styles.checkHeader}>
                      <div>
                        <b>{emp.first_name} {emp.last_name}</b>
                        <span style={styles.deptSub}>{emp.department} • Join Date: {emp.join_date}</span>
                      </div>
                      <div style={styles.progressPercent}>
                        {emp.id === 4 ? "60%" : "0%"} Complete
                      </div>
                    </div>
                    {/* Mock Progress bar */}
                    <div style={styles.progressBarBg}>
                      <div style={{ ...styles.progressBarFill, width: emp.id === 4 ? '60%' : '5%' }}></div>
                    </div>
                    {/* Checklist items */}
                    <div style={styles.subCheckItems}>
                      <div style={styles.checkBullet}><CheckCircle2 size={14} color="#4caf50" /> Upload ID Proof</div>
                      <div style={styles.checkBullet}><CheckCircle2 size={14} color="#4caf50" /> E-Sign Offer Letter</div>
                      <div style={styles.checkBullet}><CheckCircle2 size={14} color="#4caf50" /> Complete Profile Details</div>
                      <div style={styles.checkBullet}><AlertCircle size={14} color="#94a3b8" /> Submit Bank Details (Pending)</div>
                      <div style={styles.checkBullet}><AlertCircle size={14} color="#94a3b8" /> HR Welcome Call (Pending)</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Run Payroll */}
          {activeTab === 'payroll' && (
            <div style={styles.rowForm}>
              <div style={styles.formCardCol}>
                <h3>Calculate & Issue Payout</h3>
                <form onSubmit={handleRunPayroll} style={styles.form}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Select Employee</label>
                    <select 
                      value={payrollForm.employee_id} 
                      onChange={(e) => setPayrollForm({ ...payrollForm, employee_id: e.target.value })}
                      style={styles.input}
                    >
                      <option value="">-- Select --</option>
                      {employees.map(e => (
                        <option key={e.id} value={e.id}>
                          {e.first_name} {e.last_name} (₹{(e.salary || 0).toLocaleString()}/yr)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Salary Month</label>
                    <input 
                      type="text" 
                      value={payrollForm.month} 
                      onChange={(e) => setPayrollForm({ ...payrollForm, month: e.target.value })}
                      style={styles.input} 
                      placeholder="YYYY-MM"
                    />
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Bonus / Allowances (INR)</label>
                    <input 
                      type="number" 
                      value={payrollForm.bonus} 
                      onChange={(e) => setPayrollForm({ ...payrollForm, bonus: parseFloat(e.target.value) || 0 })}
                      style={styles.input}
                    />
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Deductions (Unpaid leaves/taxes) (INR)</label>
                    <input 
                      type="number" 
                      value={payrollForm.deductions} 
                      onChange={(e) => setPayrollForm({ ...payrollForm, deductions: parseFloat(e.target.value) || 0 })}
                      style={styles.input}
                    />
                  </div>
                  <button type="submit" style={styles.saveBtn}>
                    Generate & Send Payslip PDF
                  </button>
                </form>
              </div>

              <div style={styles.historyCol}>
                <h3>Issued Payroll Records</h3>
                <div style={styles.historyList}>
                  {payrollHistory.map(hist => (
                    <div key={hist.id} style={styles.historyCard}>
                      <div>
                        <b>{hist.first_name} {hist.last_name}</b> ({hist.month})
                        <div style={styles.histPayout}>Net Takehome: <b>₹{hist.net_pay.toLocaleString()}</b></div>
                      </div>
                      <button style={styles.downloadBtn} onClick={() => downloadPayslipFile(hist.id)}>
                        Download PDF
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Document Upload */}
          {activeTab === 'documents' && (
            <div style={styles.rowForm}>
              <div style={styles.formCardCol}>
                <h3>Upload Employee Document</h3>
                <form onSubmit={handleDocUpload} style={styles.form}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Select Employee</label>
                    <select 
                      value={docEmployeeId} 
                      onChange={(e) => setDocEmployeeId(e.target.value)}
                      style={styles.input}
                    >
                      <option value="">-- Select --</option>
                      {employees.map(e => (
                        <option key={e.id} value={e.id}>
                          {e.first_name} {e.last_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Document Category</label>
                    <select 
                      value={docType} 
                      onChange={(e) => setDocType(e.target.value)}
                      style={styles.input}
                    >
                      <option value="ID Proof">ID Proof</option>
                      <option value="Offer Letter">Offer Letter</option>
                      <option value="Tax Document">Tax Document</option>
                      <option value="Bank Details">Bank Details</option>
                    </select>
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Select PDF / JPG / PNG File</label>
                    <input 
                      type="file" 
                      onChange={(e) => setSelectedDocFile(e.target.files[0])}
                      style={styles.input} 
                    />
                  </div>
                  <button type="submit" style={styles.saveBtn}>
                    Upload File
                  </button>
                </form>
              </div>

              <div style={styles.historyCol}>
                <h3>Onboarding Document Archives</h3>
                <p style={{ color: '#94a3b8', fontSize: '11px', marginBottom: '10px' }}>
                  Restricted view for HR Administrators. Only PDF, JPG, and PNG uploads are archived.
                </p>
                <div style={styles.historyList}>
                  {employees.map(e => (
                    <div key={e.id} style={styles.docEmpBox}>
                      <b>{e.first_name} {e.last_name} Documents:</b>
                      <div style={styles.docChips}>
                        {e.id === 4 ? (
                          <>
                            <span style={styles.docChip}>ID_Proof.pdf</span>
                            <span style={styles.docChip}>Offer_Letter_Signed.txt</span>
                          </>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '11px' }}>No documents uploaded.</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Create Profile */}
          {activeTab === 'profiles' && (
            <div style={{ maxWidth: '500px' }}>
              <h3>Register New Employee Account</h3>
              <p style={{ color: '#94a3b8', fontSize: '12px', marginBottom: '15px' }}>
                Create profile details. The server will hash their password and trigger an email.
              </p>
              <form onSubmit={handleCreateProfile} style={styles.form}>
                <div style={styles.grid2}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>First Name</label>
                    <input 
                      type="text" 
                      value={profileForm.first_name}
                      onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                      required 
                      style={styles.input} 
                    />
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Last Name</label>
                    <input 
                      type="text" 
                      value={profileForm.last_name}
                      onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                      required 
                      style={styles.input} 
                    />
                  </div>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Email Address</label>
                  <input 
                    type="email" 
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    required 
                    style={styles.input} 
                  />
                </div>
                <div style={styles.grid2}>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Department</label>
                    <select 
                      value={profileForm.department}
                      onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                      style={styles.input}
                    >
                      <option value="HR">HR</option>
                      <option value="Engineering">Engineering</option>
                      <option value="Sales">Sales</option>
                      <option value="Marketing">Marketing</option>
                    </select>
                  </div>
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Role</label>
                    <select 
                      value={profileForm.role}
                      onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })}
                      style={styles.input}
                    >
                      <option value="Employee">Employee</option>
                      <option value="Manager">Manager</option>
                      <option value="HR Admin">HR Admin</option>
                    </select>
                  </div>
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Starting Base Salary (INR / Year)</label>
                  <input 
                    type="number" 
                    value={profileForm.salary}
                    onChange={(e) => setProfileForm({ ...profileForm, salary: parseFloat(e.target.value) || 0 })}
                    required 
                    style={styles.input} 
                  />
                </div>
                <button type="submit" style={styles.saveBtn}>
                  Create Profile & Send Welcome Email
                </button>
              </form>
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
  chartsRow: {
    display: 'flex',
    gap: '20px',
    flexWrap: 'wrap',
    marginBottom: '30px',
  },
  doubleRow: {
    display: 'flex',
    gap: '20px',
    flexWrap: 'wrap',
    marginBottom: '30px',
  },
  tableCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '20px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    flex: 1.5,
    minWidth: '320px',
  },
  tableTitle: {
    fontSize: '14px',
    fontWeight: '700',
    color: '#0f1b4c',
    marginBottom: '15px',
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
  badge: {
    padding: '3px 8px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: '700',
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
  checklistList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  checkItemCard: {
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '15px 20px',
    backgroundColor: '#f8fafc',
  },
  checkHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '10px',
  },
  deptSub: {
    display: 'block',
    fontSize: '12px',
    color: '#94a3b8',
    marginTop: '2px',
  },
  progressPercent: {
    fontWeight: '700',
    color: '#26a69a',
  },
  progressBarBg: {
    width: '100%',
    height: '6px',
    backgroundColor: '#e2e8f0',
    borderRadius: '3px',
    marginBottom: '15px',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#26a69a',
    borderRadius: '3px',
  },
  subCheckItems: {
    display: 'flex',
    gap: '20px',
    flexWrap: 'wrap',
  },
  checkBullet: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '12px',
    color: '#475569',
  },
  rowForm: {
    display: 'flex',
    gap: '30px',
    flexWrap: 'wrap',
  },
  formCardCol: {
    flex: 1,
    minWidth: '280px',
  },
  historyCol: {
    flex: 1.2,
    minWidth: '320px',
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
  historyList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    marginTop: '15px',
    maxHeight: '350px',
    overflowY: 'auto',
  },
  historyCard: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    fontSize: '13px',
  },
  histPayout: {
    fontSize: '12px',
    color: '#546e7a',
    marginTop: '2px',
  },
  downloadBtn: {
    backgroundColor: '#f0f4ff',
    border: '1px solid #1976d2',
    color: '#1976d2',
    padding: '6px 12px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '12px',
    fontWeight: '600',
  },
  docEmpBox: {
    padding: '10px 0',
    borderBottom: '1px solid #f1f5f9',
  },
  docChips: {
    display: 'flex',
    gap: '8px',
    marginTop: '6px',
  },
  docChip: {
    fontSize: '11px',
    backgroundColor: '#e2e8f0',
    color: '#475569',
    padding: '3px 8px',
    borderRadius: '4px',
  },
  grid2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '15px',
  }
};
