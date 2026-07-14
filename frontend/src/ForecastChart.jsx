import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

// Custom tooltip matched to the dashboard's dark card styling
function ForecastTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={tooltipStyles.container}>
      <div style={tooltipStyles.label}>+{label} Hrs</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} style={tooltipStyles.row}>
          <span style={{ ...tooltipStyles.dot, backgroundColor: entry.color }} />
          <span style={tooltipStyles.rowLabel}>{entry.name}</span>
          <strong style={tooltipStyles.rowValue}>{entry.value}</strong>
        </div>
      ))}
    </div>
  );
}

/**
 * ForecastChart
 *
 * Renders the 24h AQI + PM2.5 forecast as a combo chart:
 * - AQI as a filled area (primary signal, left axis)
 * - PM2.5 as a line (secondary signal, right axis)
 *
 * Props:
 *   forecast: array of { hour_ahead, predicted_aqi, predicted_pm25? }
 *             (matches the shape api.getMlForecast() already returns)
 */
export default function ForecastChart({ forecast }) {
  if (!forecast || forecast.length === 0) {
    return (
      <div style={styles.emptyState}>
        Awaiting sequence matrix initialization.
      </div>
    );
  }

  const chartData = forecast.map((slot) => ({
    hour: slot.hour_ahead,
    aqi: slot.predicted_aqi,
    pm25: slot.predicted_pm25 ?? null,
  }));

  const hasPm25 = chartData.some((d) => d.pm25 !== null && d.pm25 !== undefined);

  return (
    <div style={styles.chartWrapper}>
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="aqiFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
          <XAxis
            dataKey="hour"
            tickFormatter={(v) => `+${v}h`}
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            axisLine={{ stroke: '#334155' }}
            tickLine={false}
          />
          <YAxis
            yAxisId="aqi"
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          {hasPm25 && (
            <YAxis
              yAxisId="pm25"
              orientation="right"
              stroke="#64748b"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={36}
            />
          )}
          <Tooltip content={<ForecastTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: 12, color: '#94a3b8' }}
            iconType="circle"
            iconSize={8}
          />
          <Area
            yAxisId="aqi"
            type="monotone"
            dataKey="aqi"
            name="AQI"
            stroke="#3b82f6"
            strokeWidth={2}
            fill="url(#aqiFill)"
            dot={{ r: 3, fill: '#3b82f6', strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
          {hasPm25 && (
            <Line
              yAxisId="pm25"
              type="monotone"
              dataKey="pm25"
              name="PM2.5"
              stroke="#f59e0b"
              strokeWidth={2}
              dot={{ r: 3, fill: '#f59e0b', strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

const tooltipStyles = {
  container: {
    backgroundColor: '#0f172a',
    border: '1px solid #334155',
    borderRadius: '8px',
    padding: '10px 12px',
    fontSize: '12px',
  },
  label: { color: '#94a3b8', marginBottom: '6px', fontWeight: 600 },
  row: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' },
  dot: { width: '8px', height: '8px', borderRadius: '50%', display: 'inline-block' },
  rowLabel: { color: '#cbd5e1', marginRight: '6px' },
  rowValue: { color: '#f8fafc', marginLeft: 'auto' },
};

const styles = {
  chartWrapper: { width: '100%' },
  emptyState: {
    color: '#64748b',
    textAlign: 'center',
    width: '100%',
    padding: '40px 0',
    fontSize: '14px',
  },
};
