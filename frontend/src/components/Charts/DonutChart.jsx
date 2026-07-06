import React from 'react';

export default function DonutChart({ title, data, totalLabel }) {
  // Default values if data not provided
  const defaultData = [
    { label: 'Engineering', value: 45, color: '#1976d2' },
    { label: 'HR & Admin', value: 20, color: '#42a5f5' },
    { label: 'Sales & Marketing', value: 25, color: '#90caf9' },
    { label: 'Management', value: 10, color: '#e3f2fd' }
  ];

  const chartData = data && data.length > 0 ? data : defaultData;
  const total = chartData.reduce((sum, d) => sum + d.value, 0);

  // SVG parameters
  const radius = 50;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  
  // Calculate stroke properties for each slice
  let accumulatedPercent = 0;
  const slices = chartData.map((d) => {
    const percent = total > 0 ? d.value / total : 0;
    const strokeLength = percent * circumference;
    const strokeOffset = circumference - strokeLength + (accumulatedPercent * circumference);
    accumulatedPercent -= percent;
    return {
      ...d,
      percent,
      strokeLength,
      strokeOffset
    };
  });

  return (
    <div style={styles.container}>
      <h4 style={styles.title}>{title || 'Department breakdown'}</h4>
      <div style={styles.content}>
        
        {/* SVG Donut */}
        <div style={styles.donutWrapper}>
          <svg width="150" height="150" viewBox="0 0 150 150" style={styles.svg}>
            {/* Background base circle */}
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="#f1f5f9"
              strokeWidth={strokeWidth}
            />
            {/* Segments */}
            {slices.map((slice, idx) => (
              <circle
                key={idx}
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={slice.strokeOffset}
                transform="rotate(-90 75 75)"
                strokeLinecap="butt"
                style={{
                  transition: 'stroke-dashoffset 0.5s ease',
                }}
              />
            ))}
          </svg>
          
          {/* Centered label */}
          <div style={styles.centerText}>
            <span style={styles.centerValue}>{total}</span>
            <span style={styles.centerLabel}>{totalLabel || 'Total'}</span>
          </div>
        </div>

        {/* Legend */}
        <div style={styles.legend}>
          {slices.map((slice, idx) => (
            <div key={idx} style={styles.legendItem}>
              <div style={{ ...styles.dot, backgroundColor: slice.color }}></div>
              <div style={styles.legendInfo}>
                <span style={styles.legendName}>{slice.label}</span>
                <span style={styles.legendValue}>
                  {slice.value} ({Math.round(slice.percent * 100)}%)
                </span>
              </div>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}

const styles = {
  container: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '20px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    flex: 1,
    minWidth: '280px',
  },
  title: {
    fontSize: '14px',
    fontWeight: '700',
    color: '#0f1b4c',
    marginBottom: '15px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  content: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '20px',
    flexWrap: 'wrap',
  },
  donutWrapper: {
    position: 'relative',
    width: '150px',
    height: '150px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  svg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  centerText: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  centerValue: {
    fontSize: '22px',
    fontWeight: '700',
    color: '#0f1b4c',
    lineHeight: '1',
  },
  centerLabel: {
    fontSize: '10px',
    color: '#94a3b8',
    textTransform: 'uppercase',
    marginTop: '4px',
    fontWeight: '600',
  },
  legend: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    flex: 1,
  },
  legendItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '8px',
  },
  dot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    marginTop: '4px',
    flexShrink: 0,
  },
  legendInfo: {
    display: 'flex',
    flexDirection: 'column',
  },
  legendName: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#546e7a',
  },
  legendValue: {
    fontSize: '11px',
    color: '#94a3b8',
  }
};
