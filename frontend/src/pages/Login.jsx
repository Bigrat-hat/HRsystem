import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Eye, EyeOff } from 'lucide-react';
import { API_BASE } from '../config';

export default function Login({ setAuth }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Handle responsive layout dynamically
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth <= 768 : false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();

    // Input Validations
    if (!trimmedEmail) {
      setError('Email is required');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError('Enter a valid email address');
      return;
    }
    if (!password) {
      setError('Password is required');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error('Invalid email or password');
      }

      // Store JWT token and user info
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      
      // Update app state
      setAuth(data.user);

      // Redirect depending on role
      const role = data.user.role;
      if (role === 'Super Admin') {
        navigate('/superadmin');
      } else if (role === 'HR Admin') {
        navigate('/hradmin');
      } else if (role === 'Manager') {
        navigate('/manager');
      } else {
        navigate('/employee');
      }
    } catch (err) {
      setError('Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      {/* Background soft circles */}
      <div style={{ ...styles.bgCircle, ...styles.circle1 }}></div>
      <div style={{ ...styles.bgCircle, ...styles.circle2 }}></div>
      <div style={{ ...styles.bgCircle, ...styles.circle3 }}></div>

      {/* Main card */}
      <div style={{
        ...styles.card,
        maxWidth: isMobile ? '450px' : '900px',
        minHeight: isMobile ? 'auto' : '620px',
      }}>
        
        {/* Content Body Grid */}
        <div style={{
          ...styles.bodyGrid,
          flexDirection: isMobile ? 'column' : 'row',
        }}>
          
          {/* Left Side: Login Form */}
          <div style={{
            ...styles.leftCol,
            padding: isMobile ? '40px 24px' : '50px 60px',
          }}>
            <div style={styles.formContainer}>
              
              {/* Logo top left of the card column */}
              <div style={styles.logo}>
                <div style={styles.logoIcon}>HF</div>
                <span style={styles.logoText}>HRFlow</span>
              </div>

              <h2 style={styles.welcomeTitle}>Login</h2>

              <form onSubmit={handleLogin} style={styles.form} noValidate>
                
                {/* Email Input */}
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Email Address</label>
                  <div style={styles.inputWrapper}>
                    <User size={18} style={styles.inputIcon} />
                    <input 
                      type="email" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. employee@hrflow.com" 
                      style={styles.input}
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Password</label>
                  <div style={styles.inputWrapper}>
                    <Lock size={18} style={styles.inputIcon} />
                    <input 
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password" 
                      style={styles.input}
                    />
                    <div 
                      onClick={() => setShowPassword(!showPassword)}
                      style={styles.eyeBtn}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </div>
                  </div>
                </div>

                {/* Login Button */}
                <button 
                  type="submit" 
                  disabled={loading}
                  style={styles.loginBtn}
                  className="glow-button"
                >
                  {loading ? (
                    <>
                      <span className="spinner"></span>
                      Logging in...
                    </>
                  ) : (
                    'Login'
                  )}
                </button>

                {error && <div style={styles.errorAlert}>{error}</div>}
              </form>

              <p style={styles.footerText}>
                Contact your HR Admin if you need access
              </p>
            </div>
          </div>

          {/* Right Side: Isometric Laptop Illustration */}
          {!isMobile && (
            <div style={styles.rightCol}>
              <div style={styles.illustrationBg}>
                <div style={{ ...styles.mShape, ...styles.mShape1 }}></div>
                <div style={{ ...styles.mShape, ...styles.mShape2 }}></div>
                
                {/* Premium Isometric SVG laptop */}
                <svg viewBox="0 0 400 400" style={styles.isometricSvg}>
                  {/* Defs for gradients */}
                  <defs>
                    <linearGradient id="laptopScreen" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#0f1b4c" />
                      <stop offset="100%" stopColor="#1a3675" />
                    </linearGradient>
                    <linearGradient id="laptopBody" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#cfd8dc" />
                      <stop offset="100%" stopColor="#90a4ae" />
                    </linearGradient>
                    <linearGradient id="tealGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#26a69a" stopOpacity="0.8" />
                      <stop offset="100%" stopColor="#80cbc4" stopOpacity="0.2" />
                    </linearGradient>
                  </defs>

                  {/* Floating Shapes behind */}
                  <circle cx="200" cy="180" r="90" fill="url(#tealGlow)" />
                  <circle cx="290" cy="140" r="40" fill="#b2dfdb" opacity="0.5" />
                  <circle cx="110" cy="240" r="50" fill="#80cbc4" opacity="0.4" />

                  {/* Laptop Base Shadow */}
                  <ellipse cx="200" cy="270" rx="140" ry="30" fill="rgba(0,0,0,0.06)" />

                  {/* Isometric Laptop Base (Bottom Part) */}
                  <polygon points="70,260 200,290 330,260 200,240" fill="url(#laptopBody)" />
                  <polygon points="70,260 200,290 200,298 70,268" fill="#78909c" />
                  <polygon points="200,290 330,260 330,268 200,298" fill="#546e7a" />
                  
                  {/* Keyboard area shadow */}
                  <polygon points="100,256 200,278 300,256 200,244" fill="#90a4ae" />

                  {/* Trackpad */}
                  <polygon points="180,277 200,281 220,277 200,273" fill="#cfd8dc" />

                  {/* Isometric Laptop Screen (Top Part) */}
                  {/* Screen Frame */}
                  <polygon points="90,240 200,220 310,240 200,100" fill="#37474f" />
                  <polygon points="90,240 95,241 200,105 200,100" fill="#263238" />

                  {/* Active Screen Content */}
                  <polygon points="105,230 200,213 295,230 200,115" fill="url(#laptopScreen)" />

                  {/* Code Lines on Screen */}
                  <polygon points="120,205 150,200 150,202 120,207" fill="#80cbc4" />
                  <polygon points="130,195 180,187 180,189 130,197" fill="#ffb74d" />
                  <polygon points="140,180 220,167 220,169 140,182" fill="#26a69a" />
                  <polygon points="150,165 240,150 240,152 150,167" fill="#64b5f6" />
                  <polygon points="160,150 200,143 200,145 160,152" fill="#ffb74d" />

                  {/* Small floating UI panel */}
                  <g transform="translate(230, 180)">
                    <polygon points="0,30 60,40 100,20 40,10" fill="#ffffff" opacity="0.9" />
                    <polygon points="0,30 60,40 60,43 0,33" fill="#cfd8dc" />
                    <polygon points="60,40 100,20 100,23 60,43" fill="#b0bec5" />
                    <polygon points="15,25 35,28 35,30 15,27" fill="#4caf50" />
                    <polygon points="40,20 80,11 80,13 40,22" fill="#1976d2" />
                  </g>

                  {/* Analytics graph floating panel */}
                  <g transform="translate(60, 110)">
                    <polygon points="0,30 50,40 90,20 40,10" fill="#ffffff" opacity="0.95" />
                    <polygon points="0,30 50,40 50,43 0,33" fill="#cfd8dc" />
                    <polygon points="50,40 90,20 90,23 50,43" fill="#b0bec5" />
                    {/* Small Bar graph */}
                    <polygon points="10,25 20,27 20,22 10,20" fill="#26a69a" />
                    <polygon points="25,23 35,25 35,16 25,14" fill="#26a69a" />
                    <polygon points="40,20 50,22 50,9 40,7" fill="#26a69a" />
                  </g>
                </svg>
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
    minHeight: '100vh',
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e0f5f5', // Light teal/mint background
    position: 'relative',
    overflow: 'hidden',
    padding: '20px',
  },
  bgCircle: {
    position: 'absolute',
    borderRadius: '50%',
    filter: 'blur(40px)',
    zIndex: 1,
  },
  circle1: {
    width: '400px',
    height: '400px',
    backgroundColor: '#b2dfdb',
    top: '-100px',
    left: '-100px',
    opacity: 0.6,
  },
  circle2: {
    width: '500px',
    height: '500px',
    backgroundColor: '#80cbc4',
    bottom: '-150px',
    right: '-100px',
    opacity: 0.5,
  },
  circle3: {
    width: '300px',
    height: '300px',
    backgroundColor: '#e0f2f1',
    top: '30%',
    right: '20%',
    opacity: 0.7,
  },
  card: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.08)',
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    zIndex: 10,
    overflow: 'hidden',
    transition: 'all 0.3s ease',
  },
  bodyGrid: {
    display: 'flex',
    flex: 1,
  },
  leftCol: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
  },
  rightCol: {
    flex: 1,
    background: 'linear-gradient(135deg, #f0fafa 0%, #e0f2f1 100%)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    borderLeft: '1px solid #e0f2f1',
    position: 'relative',
    overflow: 'hidden',
  },
  illustrationBg: {
    width: '100%',
    height: '100%',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  isometricSvg: {
    width: '85%',
    height: '85%',
    maxWidth: '350px',
    zIndex: 5,
  },
  formContainer: {
    maxWidth: '400px',
    width: '100%',
    margin: '0 auto',
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '35px',
  },
  logoIcon: {
    backgroundColor: '#26a69a',
    color: '#ffffff',
    fontWeight: 'bold',
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '14px',
  },
  logoText: {
    fontSize: '20px',
    fontWeight: '700',
    color: '#0f1b4c',
  },
  welcomeTitle: {
    fontSize: '32px',
    fontWeight: '700',
    color: '#0f1b4c',
    marginBottom: '28px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#475569',
  },
  inputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  inputIcon: {
    position: 'absolute',
    left: '12px',
    color: '#94a3b8',
    pointerEvents: 'none',
  },
  input: {
    width: '100%',
    padding: '12px 40px 12px 38px',
    borderRadius: '10px',
    border: '1.5px solid #e0e0e0',
    fontSize: '14px',
    outline: 'none',
    transition: 'border-color 0.2s',
  },
  eyeBtn: {
    position: 'absolute',
    right: '12px',
    color: '#94a3b8',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
  },
  loginBtn: {
    backgroundColor: '#26a69a',
    color: '#ffffff',
    border: 'none',
    padding: '14px',
    borderRadius: '10px',
    fontWeight: '600',
    fontSize: '15px',
    cursor: 'pointer',
    marginTop: '10px',
  },
  errorAlert: {
    color: '#dc2626',
    fontSize: '13px',
    fontWeight: '500',
    textAlign: 'center',
    marginTop: '10px',
  },
  footerText: {
    fontSize: '13px',
    color: '#64748b',
    textAlign: 'center',
    marginTop: '25px',
  },
  mShape: {
    position: 'absolute',
    borderRadius: '50%',
    filter: 'blur(20px)',
  },
  mShape1: {
    width: '150px',
    height: '150px',
    backgroundColor: '#b2dfdb',
    top: '-30px',
    right: '-30px',
    opacity: 0.5,
  },
  mShape2: {
    width: '100px',
    height: '100px',
    backgroundColor: '#80cbc4',
    bottom: '-20px',
    left: '-20px',
    opacity: 0.5,
  }
};
