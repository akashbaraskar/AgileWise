import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import ChartCard from '../analytics/ChartCard';

const PALETTE = ['#EE703F', '#77D9C1', '#E8B84B', '#67B8E3', '#E55B4D', '#9CA8FF', '#8796A0'];

const DARK_TOOLTIP_STYLE = {
  backgroundColor: '#13191D',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '12px',
  color: '#F2F5F7',
  fontSize: '12px',
  boxShadow: '0 16px 32px -12px rgba(0, 0, 0, 0.75)',
};

export function SimpleBarChartCard({
  title,
  subtitle,
  data = [],
  xKey = 'name',
  series = [{ key: 'value', label: 'Count', color: '#EE703F' }],
  emptyMessage = 'No data available yet.',
}) {
  const isEmpty = !Array.isArray(data) || data.length === 0 || data.every((d) => series.every((s) => !d[s.key]));
  return (
    <ChartCard title={title} subtitle={subtitle} isEmpty={isEmpty} emptyMessage={emptyMessage}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
          <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: '#8796A0' }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#8796A0' }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <Tooltip contentStyle={DARK_TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
          {series.length > 1 ? <Legend wrapperStyle={{ fontSize: '12px', color: '#B7C3CA' }} /> : null}
          {series.map((s, idx) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              fill={s.color || PALETTE[idx % PALETTE.length]}
              radius={[6, 6, 0, 0]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function SimplePieChartCard({
  title,
  subtitle,
  data = [],
  nameKey = 'name',
  valueKey = 'value',
  emptyMessage = 'No distribution data available yet.',
}) {
  const cleanData = (data || []).filter((d) => Number(d[valueKey]) > 0);
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      isEmpty={cleanData.length === 0}
      emptyMessage={emptyMessage}
    >
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={cleanData}
            dataKey={valueKey}
            nameKey={nameKey}
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={78}
            paddingAngle={3}
            stroke="rgba(14,19,22,0.8)"
            strokeWidth={2}
          >
            {cleanData.map((entry, idx) => (
              <Cell
                key={entry[nameKey] || idx}
                fill={entry.color || PALETTE[idx % PALETTE.length]}
              />
            ))}
          </Pie>
          <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: '12px', color: '#B7C3CA' }} />
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function SimpleLineChartCard({
  title,
  subtitle,
  data = [],
  xKey = 'name',
  series = [{ key: 'value', label: 'Value', color: '#77D9C1' }],
  emptyMessage = 'No trend data available yet.',
}) {
  const isEmpty = !Array.isArray(data) || data.length === 0;
  return (
    <ChartCard title={title} subtitle={subtitle} isEmpty={isEmpty} emptyMessage={emptyMessage}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
          <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: '#8796A0' }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#8796A0' }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: '12px', color: '#B7C3CA' }} />
          {series.map((s, idx) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color || PALETTE[idx % PALETTE.length]}
              strokeWidth={2.5}
              dot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
