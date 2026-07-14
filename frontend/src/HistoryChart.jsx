import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

function HistoryTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={tooltipStyles.container}>
      <div style={tooltipStyles.label}>{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} style={tooltipStyles.row}>
          <span style={{ ...tooltipStyles.dot, backgroundColor: entry.color }} />
          <span style={tooltipStyles.rowLabel}>{entry.name}</span>
          <strong style={tooltipStyles.rowValue}>
            {entry.value}
            {entry.dataKey === 'temperature' ? '°C' : '%'}
          </strong>
        </div>
      ))}
    </div>
  );
}

/**
 * HistoryChart
 *
 * Renders recent temperature + humidity readings as dual line series.
 *
 * Props:
 *   history: array of { timestamp, temperature, humidity }
 *            (matches the shape api.getWeatherData() already returns,
 *             which is ordered newest-first -- this component reverses
 *             it internally so the chart reads oldest -> newest, left to right)
 */
export default function HistoryChart({ history }) {
  const chartData = useMemo(() => {
    if (!history || history.length === 0) return [];
    return [...history]
      .reverse()
      .map((row) => ({
        time: formatTime(row.timestamp),
        temperature: row.temperature,
        humidity: row.humidity,
      }));
  }, [history]);

  if (chartData.length === 0) {
    return (
      <div style={styles.emptyState}>
        No historical telemetry logged yet for this node.
      </div>
    );
  }

  return (
    <div style={styles.chartWrapper}>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
          <XAxis
            dataKey="time"
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            axisLine={{ stroke: '#334155' }}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={32}
          />
          <Tooltip content={<HistoryTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: 12, color: '#94a3b8' }}
            iconType="circle"
            iconSize={8}
          />
          <Line
            type="monotone"
            dataKey="temperature"
            name="Temperature"
            stroke="#ef4444"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5 }}
          />
          <Line
            type="monotone"
            dataKey="humidity"
            name="Humidity"
            stroke="#10b981"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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
