import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChartCard from './ChartCard';
import { TASK_CATEGORY_LABELS, TASK_EXECUTION_STATUS_LABELS, TASK_PRIORITY_LABELS } from '../../utils/constants';

const CHART_COLORS = ['#EE703F', '#77D9C1', '#67B8E3', '#E8B84B', '#E55B4D', '#9CA8FF'];

const DARK_TOOLTIP = {
  backgroundColor: '#13191D',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: 12,
  color: '#F2F5F7',
  fontSize: 12,
  boxShadow: '0 16px 32px -12px rgba(0, 0, 0, 0.75)',
};

const AXIS_TICK = { fontSize: 11, fill: '#8796A0' };
const GRID_STROKE = 'rgba(255,255,255,0.07)';

export function SprintBurndownChart({ burndown }) {
  const series = burndown?.series || [];
  const sprint = burndown?.sprint;

  return (
    <ChartCard
      title={`Sprint Burndown${sprint ? ` — ${sprint.code}: ${sprint.name}` : ''}`}
      subtitle={burndown?.note || 'Ideal remaining vs actual story point burndown'}
      badge={
        sprint ? (
          <span className="tw-tabular rounded-full border border-[#EE703F]/35 bg-[#EE703F]/14 px-2.5 py-0.5 text-[11px] font-semibold text-[#F7966F]">
            Initial: {sprint.initialCommittedPoints} pts · Current: {sprint.currentCommittedPoints} pts
          </span>
        ) : null
      }
      isEmpty={series.length === 0}
      emptyMessage={burndown?.note || 'Insufficient historical sprint data for burndown yet.'}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
          <XAxis dataKey="day" tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <Tooltip contentStyle={DARK_TOOLTIP} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#B7C3CA' }} />
          <Line
            type="monotone"
            dataKey="idealRemaining"
            name="Ideal Remaining"
            stroke="#8796A0"
            strokeDasharray="5 5"
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="actualRemaining"
            name="Actual Remaining"
            stroke="#EE703F"
            strokeWidth={2.5}
            connectNulls={false}
          />
          <Line
            type="monotone"
            dataKey="scopeCommitted"
            name="Scope Committed"
            stroke="#E8B84B"
            strokeDasharray="2 2"
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function ProjectBurnupChart({ burnup }) {
  const series = burnup?.series || [];

  return (
    <ChartCard
      title="Project Burnup Chart"
      subtitle="Tracks total committed scope vs completed story points over recorded snapshots"
      badge={
        <span className="tw-tabular rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-semibold text-[#B7C3CA]">
          Scope: {burnup?.currentTotalScope || 0} pts · Done: {burnup?.currentCompleted || 0} pts
        </span>
      }
      isEmpty={series.length === 0}
      emptyMessage="Record analytics snapshots or complete sprints to visualize historical burnup."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
          <XAxis dataKey="date" tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <Tooltip contentStyle={DARK_TOOLTIP} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#B7C3CA' }} />
          <Line
            type="monotone"
            dataKey="totalScope"
            name="Total Committed Scope"
            stroke="#8796A0"
            strokeWidth={2}
          />
          <Line
            type="monotone"
            dataKey="completedPoints"
            name="Completed Points"
            stroke="#77D9C1"
            strokeWidth={2.5}
          />
          <Line
            type="monotone"
            dataKey="remainingWork"
            name="Remaining Work"
            stroke="#E8B84B"
            strokeDasharray="4 4"
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function SprintVelocityChart({ velocity }) {
  const series = velocity?.series || [];

  return (
    <ChartCard
      title="Sprint Velocity Chart"
      subtitle={
        velocity?.hasMeasuredVelocity
          ? `Avg Velocity: ${velocity.averageVelocity} pts · Recent: ${velocity.recentVelocity} pts · Trend: ${velocity.trend} · Commitment Rate: ${velocity.commitmentCompletionRate}%`
          : `Provisional planned capacity: ${velocity?.provisionalPlannedCapacityPoints || 20} pts/sprint (awaiting completed sprint measurements)`
      }
      badge={
        <span className="tw-tabular rounded-full border border-[#5ECBB0]/35 bg-[#5ECBB0]/14 px-2.5 py-0.5 text-[11px] font-semibold text-[#77D9C1]">
          {velocity?.completedSprintsCount || 0} Completed Sprint(s)
        </span>
      }
      isEmpty={series.length === 0}
      emptyMessage="Complete at least one sprint to measure real historical velocity (incomplete user stories are excluded)."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
          <XAxis dataKey="sprintCode" tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <Tooltip contentStyle={DARK_TOOLTIP} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#B7C3CA' }} />
          <Bar dataKey="initialCommittedPoints" name="Initial Committed" fill="#66757F" radius={[4, 4, 0, 0]} />
          <Bar dataKey="finalCommittedPoints" name="Final Committed" fill="#67B8E3" radius={[4, 4, 0, 0]} />
          <Bar dataKey="completedPoints" name="Completed" fill="#77D9C1" radius={[4, 4, 0, 0]} />
          <Bar dataKey="unfinishedPoints" name="Unfinished" fill="#E55B4D" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function CumulativeFlowChart({ cfd }) {
  const series = cfd?.series || [];

  return (
    <ChartCard
      title="Cumulative Flow Diagram"
      subtitle={`Current WIP: ${cfd?.wipCount || 0} task(s)${
        cfd?.bottleneckColumn
          ? ` · Highest active stage: ${TASK_EXECUTION_STATUS_LABELS[cfd.bottleneckColumn] || cfd.bottleneckColumn}`
          : ''
      }`}
      badge={
        <span className="tw-tabular rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-[#B7C3CA]">
          {cfd?.hasHistoricalSnapshots ? `${series.length} Snapshot Day(s)` : 'Live Snapshot Baseline'}
        </span>
      }
      isEmpty={series.length === 0}
      emptyMessage="Generate tasks and capture daily snapshots to inspect Cumulative Flow bottlenecks."
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
          <XAxis dataKey="date" tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
          <Tooltip contentStyle={DARK_TOOLTIP} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#B7C3CA' }} />
          <Area type="monotone" dataKey="done" stackId="1" name="Done" stroke="#5ECBB0" fill="#5ECBB0" fillOpacity={0.55} />
          <Area type="monotone" dataKey="testing" stackId="1" name="Testing" stroke="#9CA8FF" fill="#9CA8FF" fillOpacity={0.55} />
          <Area type="monotone" dataKey="in_review" stackId="1" name="In Review" stroke="#E8B84B" fill="#E8B84B" fillOpacity={0.55} />
          <Area type="monotone" dataKey="in_progress" stackId="1" name="In Progress" stroke="#67B8E3" fill="#67B8E3" fillOpacity={0.55} />
          <Area type="monotone" dataKey="todo" stackId="1" name="To Do" stroke="#8796A0" fill="#8796A0" fillOpacity={0.4} />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function TaskDistributionCharts({ distributions, onFilterSelect }) {
  const statusRows = (distributions?.byStatus || []).map((r) => ({
    ...r,
    label: TASK_EXECUTION_STATUS_LABELS[r.key] || r.key,
  }));
  const priorityRows = (distributions?.byPriority || []).map((r) => ({
    ...r,
    label: TASK_PRIORITY_LABELS[r.key] || r.key,
  }));
  const categoryRows = (distributions?.byCategory || []).map((r) => ({
    ...r,
    label: TASK_CATEGORY_LABELS[r.key] || r.key,
  }));
  const roleRows = (distributions?.byRole || []).map((r) => ({ ...r, label: r.key }));
  const sprintRows = (distributions?.bySprint || []).map((r) => ({ ...r, label: r.key }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Task Distribution by Status"
        subtitle="Click a bar or status pill to inspect matching tasks"
        isEmpty={statusRows.every((r) => r.count === 0)}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={statusRows} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
            <XAxis dataKey="label" tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
            <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
            <Tooltip contentStyle={DARK_TOOLTIP} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
            <Bar
              dataKey="count"
              name="Tasks"
              radius={[6, 6, 0, 0]}
              onClick={(entry) => onFilterSelect && onFilterSelect('status', entry.key)}
            >
              {statusRows.map((row, idx) => (
                <Cell key={row.key} fill={CHART_COLORS[idx % CHART_COLORS.length]} className="cursor-pointer" />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Task Distribution by Priority"
        subtitle="Click a priority bar to inspect filtered tasks"
        isEmpty={priorityRows.every((r) => r.count === 0)}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={priorityRows} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
            <XAxis dataKey="label" tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
            <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
            <Tooltip contentStyle={DARK_TOOLTIP} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
            <Bar
              dataKey="count"
              name="Tasks"
              radius={[6, 6, 0, 0]}
              onClick={(entry) => onFilterSelect && onFilterSelect('priority', entry.key)}
            >
              {priorityRows.map((row, idx) => (
                <Cell key={row.key} fill={CHART_COLORS[(idx + 3) % CHART_COLORS.length]} className="cursor-pointer" />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Task Distribution by Category"
        subtitle="Engineering specialization breakdown"
        isEmpty={categoryRows.length === 0}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={categoryRows} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#8796A0' }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
            <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
            <Tooltip contentStyle={DARK_TOOLTIP} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
            <Bar
              dataKey="count"
              name="Tasks"
              fill="#67B8E3"
              radius={[6, 6, 0, 0]}
              onClick={(entry) => onFilterSelect && onFilterSelect('category', entry.key)}
            />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Task Distribution by Sprint & Team Role"
        subtitle="Counts per sprint vs recommended team roles"
        isEmpty={sprintRows.length === 0 && roleRows.length === 0}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={roleRows.length > 0 ? roleRows : sprintRows} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#8796A0' }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
            <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
            <Tooltip contentStyle={DARK_TOOLTIP} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
            <Bar dataKey="count" name="Tasks" fill="#EE703F" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
