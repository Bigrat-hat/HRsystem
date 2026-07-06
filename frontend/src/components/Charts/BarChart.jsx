import React, { useState } from 'react';

export default function BarChart({ data }) {
  const [hoveredBar, setHoveredBar] = useState(null);

  // Default monthly salary values if data is not loaded
  const defaultData = [
    { month: 'Jan', value: 45 },
    { month: 'Feb', value: 50 },
    { month: 'Mar', value: 48 },
    { month: 'Apr', value: 55 },
    { month: 'May', value: 58 },
    { month: 'Jun', value: 65 },
    { month: 'Jul', value: 62 },
    { month: 'Aug', value: 68 },
    { month: 'Sep', value: 70 },
    { month: 'Oct', value: 72 },
    { month: 'Nov', value: 75 },
    { month: 'Dec', value: 80 }
  ];

  const chartData = data && data.length > 0 ? data : defaultData;

  // SVG parameters
  const svgWidth = 500;
  const svgHeight = 250;
  const paddingLeft = 40;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 40;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  const maxVal = Math.max(...chartData.map(d => d.value));
  const scaleY = maxVal > 0 ? chartHeight / (maxVal * 1.1) : 1;
  const barWidth = (chartWidth / chartData.length) - 10;

  return (
    <div style={styles.container}>
      <h4 style={styles.title}>Monthly Payroll Payouts (₹k)</h4>
      <div style={styles.svgWrapper}>
        <svg width="100%" height="100%" viewBox={`0 0 ${svgWidth} ${svgHeight}`} preserveAspectRatio="xMidYMid meet">
          {/* Grid lines */}
          {[0.25, 0.5, 0.75, 1].map((ratio, index) => {
            const y = paddingTop + chartHeight - (chartHeight * ratio);
            return (
              <g key={index}>
                <line 
                  x1={paddingLeft} 
                  y1={y} 
                  x2={svgWidth - paddingRight} 
                  y2={y} 
                  stroke="#e2e8f0" 
                  strokeWidth="1" 
                  strokeDasharray="4 4"
                />
                <text 
                  x={paddingLeft - 8} 
                  y={y + 4} 
                  textAnchor="end" 
                  fontSize="10" 
                  fill="#94a3b8"
                >
                  {Math.round(maxVal * ratio)}
                </text>
              </g>
            );
          })}

          {/* X and Y axes */}
          <line 
            x1={paddingLeft} 
            y1={paddingTop + chartHeight} 
            x2={svgWidth - paddingRight} 
            y2={paddingTop + chartHeight} 
            stroke="#cbd5e1" 
            strokeWidth="1.5"
          />

          {/* Bar rendering */}
          {chartData.map((d, index) => {
            const barHeight = d.value * scaleY;
            const x = paddingLeft + (index * (chartWidth / chartData.length)) + 5;
            const y = paddingTop + chartHeight - barHeight;
            const isHovered = hoveredBar === index;

            return (
              <g 
                key={d.month}
                onMouseEnter={() => setHoveredBar(index)}
                onMouseLeave={() => setHoveredBar(null)}
              >
                {/* Main bar: soft purple-blue (#7986cb) with rounded top */}
                <path 
                  d={`
                    M ${x},${y + 6} 
                    Q ${x},${y} ${x + 6},${y} 
                    L ${x + barWidth - 6},${y} 
                    Q ${x + barWidth},${y} ${x + barWidth},${y + 6} 
                    L ${x + barWidth},${paddingTop + chartHeight} 
                    L ${x},${paddingTop + chartHeight} Z
                  `}
                  fill={isHovered ? '#5c6bc0' : '#7986cb'}
                  style={{
                    transition: 'fill 0.2s ease',
                    cursor: 'pointer'
                  }}
                />

                {/* X axis labels */}
                <text 
                  x={x + (barWidth / 2)} 
                  y={paddingTop + chartHeight + 18} 
                  textAnchor="middle" 
                  fontSize="11" 
                  fontWeight="500"
                  fill="#546e7a"
                >
                  {d.month}
                </text>

                {/* Tooltip on hover */}
                {isHovered && (
                  <g>
                    {/* Tooltip background */}
                    <rect 
                      x={x + (barWidth / 2) - 30} 
                      y={y - 25} 
                      width="60" 
                      height="20" 
                      rx="4" 
                      fill="#0f1b4c" 
                    />
                    <text 
                      x={x + (barWidth / 2)} 
                      y={y - 12} 
                      textAnchor="middle" 
                      fill="#ffffff" 
                      fontSize="10" 
                      fontWeight="bold"
                    >
                      ₹{d.value}k
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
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
    flex: 1.2,
    minWidth: '320px',
  },
  title: {
    fontSize: '14px',
    fontWeight: '700',
    color: '#0f1b4c',
    marginBottom: '15px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  svgWrapper: {
    width: '100%',
    height: '210px',
  }
};
