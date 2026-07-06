import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function StatCard({ label, value, change, isPositive, ringColor, ringPercentage }) {
  // SVG Donut calculation
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (ringPercentage / 100) * circumference;

  return (
    <div style={styles.card}>
      {/* Left side: Metrics */}
      <div style={styles.left}>
        <span style={styles.label}>{label}</span>
        <h3 style={styles.value}>{value}</h3>
        <div style={styles.changeRow}>
          <div 
            style={{
              ...styles.badge,
              color: isPositive ? '#4caf50' : '#f44336',
              backgroundColor: isPositive ? '#e8f5e9' : '#ffebee'
            }}
          >
            {isPositive ? <ArrowUpRight size={14} style={{ marginRight: 2 }} /> : <ArrowDownRight size={14} style={{ marginRight: 2 }} />}
            {change}%
          </div>
          <span style={styles.subtext}>Last month</span>
        </div>
      </div>

      {/* Right side: SVG Donut Progress */}
      <div style={styles.right}>
        <div style={styles.ringWrapper}>
          <svg width="70" height="70" style={styles.svg}>
            {/* Background Circle */}
            <circle
              cx="35"
              cy="35"
              r={radius}
              fill="transparent"
              stroke="#f1f5f9"
              strokeWidth="6"
            />
            {/* Foreground Progress Circle */}
            <circle
              cx="35"
              cy="35"
              r={radius}
              fill="transparent"
              stroke={ringColor}
              strokeWidth="6"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              transform="rotate(-90 35 35)"
              style={{
                transition: 'stroke-dashoffset 0.8s ease-in-out',
              }}
            />
          </svg>
          {/* Text inside Ring */}
          <div style={styles.percentageText} fill={ringColor}>
            {ringPercentage}%
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '20px 24px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flex: 1,
    minWidth: '220px',
    transition: 'transform 0.2s, box-shadow 0.2s',
    ':hover': {
      transform: 'translateY(-2px)',
      boxShadow: '0 5px 15px rgba(0,0,0,0.12)',
    }
  },
  left: {
    display: 'flex',
    flexDirection: 'column',
  },
  label: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: '8px',
  },
  value: {
    fontSize: '26px',
    fontWeight: '700',
    color: '#0f1b4c',
    marginBottom: '8px',
  },
  changeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  badge: {
    display: 'flex',
    alignItems: 'center',
    fontSize: '11px',
    fontWeight: '700',
    padding: '3px 8px',
    borderRadius: '20px',
  },
  subtext: {
    fontSize: '11px',
    color: '#94a3b8',
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringWrapper: {
    position: 'relative',
    width: '70px',
    height: '70px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  svg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  percentageText: {
    fontSize: '13px',
    fontWeight: '700',
    color: '#0f1b4c',
    zIndex: 2,
  }
};
