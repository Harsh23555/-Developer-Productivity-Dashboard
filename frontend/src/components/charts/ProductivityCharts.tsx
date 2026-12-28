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
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ProductivityAnalytics, ProjectAnalytics, TaskAnalytics } from '@/types';

const tooltipStyle = {
  backgroundColor: 'hsl(222 39% 11%)',
  borderColor: 'hsl(222 28% 22%)',
  borderRadius: '0.625rem',
  fontSize: '12px',
  color: '#f1f5f9',
  boxShadow: '0 10px 25px rgba(0,0,0,0.35)',
};

const axisTickStyle = { fill: 'hsl(217 18% 60%)', fontSize: 11 };

function ChartEmpty({ message = 'No data recorded for this period yet.' }: { message?: string }) {
  return (
    <div className="flex h-[240px] items-center justify-center text-xs text-muted-foreground">
      {message}
    </div>
  );
}

export function DailyProductivityChart({ data }: { data: ProductivityAnalytics['daily'] }) {
  const hasData = data.some((d) => d.score > 0 || d.completed > 0 || d.workMinutes > 0 || d.focusMinutes > 0);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Daily Productivity Score</CardTitle>
        <CardDescription>Daily score derived from task goal attainment and logged focus/work time</CardDescription>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <ChartEmpty />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 28% 19%)" vertical={false} />
              <XAxis dataKey="label" tick={axisTickStyle} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} tick={axisTickStyle} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area
                type="monotone"
                dataKey="score"
                name="Productivity Score"
                stroke="#6366f1"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#scoreGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function WeeklyTaskCompletionChart({ data }: { data: ProductivityAnalytics['weekly'] }) {
  const hasData = data.some((d) => d.completed > 0 || d.created > 0);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Weekly Task Completion</CardTitle>
        <CardDescription>Tasks created vs completed over the last 4 weeks</CardDescription>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <ChartEmpty />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 28% 19%)" vertical={false} />
              <XAxis dataKey="week" tick={axisTickStyle} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={axisTickStyle} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="created" name="Created" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function MonthlyProductivityTrendChart({ data }: { data: ProductivityAnalytics['monthly'] }) {
  const hasData = data.some((d) => d.completed > 0 || d.created > 0);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Monthly Productivity Trend</CardTitle>
        <CardDescription>6-month completion velocity and completion rate (%)</CardDescription>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <ChartEmpty />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 28% 19%)" vertical={false} />
              <XAxis dataKey="month" tick={axisTickStyle} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={axisTickStyle} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line
                type="monotone"
                dataKey="completed"
                name="Completed Tasks"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="created"
                name="Created Tasks"
                stroke="#6366f1"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function TaskStatusDistributionChart({ data }: { data: TaskAnalytics['byStatus'] }) {
  const total = data.reduce((a, b) => a + b.count, 0);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Task Status Distribution</CardTitle>
        <CardDescription>Breakdown of all {total} tasks across workflow states</CardDescription>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <ChartEmpty message="Create tasks to view status distribution." />
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="w-full sm:w-1/2 h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.filter((d) => d.count > 0)}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {data
                      .filter((d) => d.count > 0)
                      .map((entry) => (
                        <Cell key={entry.status} fill={entry.color} stroke="transparent" />
                      ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full sm:w-1/2 space-y-2.5">
              {data.map((item) => {
                const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
                return (
                  <div key={item.status} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-muted-foreground">{item.label}</span>
                    </div>
                    <span className="font-mono font-medium">
                      {item.count} <span className="text-muted-foreground">({pct}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ProjectProgressChart({ projects }: { projects: ProjectAnalytics['projects'] }) {
  const chartData = projects.slice(0, 7).map((p) => ({
    name: p.name.length > 18 ? `${p.name.slice(0, 17)}…` : p.name,
    progress: p.progress,
    fullName: p.name,
  }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>Project Progress</CardTitle>
        <CardDescription>Completion percentage calculated from linked tasks</CardDescription>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <ChartEmpty message="Create a project to monitor progress." />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 28% 19%)" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} tick={axisTickStyle} tickLine={false} axisLine={false} unit="%" />
              <YAxis type="category" dataKey="name" width={115} tick={axisTickStyle} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value: number) => [`${value}%`, 'Progress']}
              />
              <Bar dataKey="progress" fill="#6366f1" radius={[0, 6, 6, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function WorkloadDistributionChart({
  projects,
  byPriority,
}: {
  projects: ProjectAnalytics['projects'];
  byPriority: TaskAnalytics['byPriority'];
}) {
  const hasHours = projects.some((p) => p.workHours > 0 || p.focusMinutes > 0);
  const hoursData = projects
    .filter((p) => p.workHours > 0 || p.focusMinutes > 0)
    .slice(0, 6)
    .map((p) => ({
      name: p.name.length > 14 ? `${p.name.slice(0, 13)}…` : p.name,
      workHours: p.workHours,
      focusHours: Number((p.focusMinutes / 60).toFixed(2)),
    }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>{hasHours ? 'Workload Distribution (Hours)' : 'Workload by Priority'}</CardTitle>
        <CardDescription>
          {hasHours
            ? 'Work session and Pomodoro focus hours logged per project'
            : 'Task volume distributed across priority levels'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {hasHours ? (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={hoursData} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 28% 19%)" vertical={false} />
              <XAxis dataKey="name" tick={axisTickStyle} tickLine={false} axisLine={false} />
              <YAxis tick={axisTickStyle} tickLine={false} axisLine={false} unit="h" />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="workHours" name="Work Hours" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} maxBarSize={36} />
              <Bar dataKey="focusHours" name="Focus Hours" stackId="a" fill="#8b5cf6" radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        ) : byPriority.every((b) => b.count === 0) ? (
          <ChartEmpty />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={byPriority} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 28% 19%)" vertical={false} />
              <XAxis dataKey="label" tick={axisTickStyle} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={axisTickStyle} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]} maxBarSize={38}>
                {byPriority.map((entry) => (
                  <Cell key={entry.priority} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
