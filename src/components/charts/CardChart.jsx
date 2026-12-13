import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function CardChart({ chartType, chartData, theme }) {
  if (!chartData || chartData.length === 0 || chartType === 'none') {
    return null;
  }

  const axisColor = theme?.textSecondary || '#128C5E';
  const strokeColor = theme?.chartStroke || '#075E45';
  const fillColor = theme?.chartFill || '#25D366';
  const isDark = Boolean(theme?.isDark);

  const barShades = isDark
    ? ['#25D366', '#B9F5D0', '#128C5E', '#6EE7B7', '#34D399', '#A7F3D0']
    : ['#075E45', '#128C5E', '#25D366', '#0D9488', '#061C15', '#10B981'];

  const tooltipStyle = {
    backgroundColor: isDark ? '#061C15' : '#FFFFFF',
    border: `1px solid ${theme?.panelBorder || 'rgba(7, 94, 69, 0.25)'}`,
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#FFFFFF' : '#061C15',
  };

  if (chartType === 'monthly' || chartType === 'eras') {
    const gradId = `wrapArea_${theme?.id || 'default'}`;
    return (
      <div className="h-[190px] w-full min-w-[240px]">
        <ResponsiveContainer width="100%" height={190} minWidth={240}>
          <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -18, bottom: 2 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={fillColor} stopOpacity={0.55} />
                <stop offset="95%" stopColor={fillColor} stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={strokeColor}
              strokeWidth={3}
              fill={`url(#${gradId})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (chartType === 'hourly') {
    return (
      <div className="h-[175px] w-full min-w-[240px]">
        <ResponsiveContainer width="100%" height={175} minWidth={240}>
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 2 }}>
            <XAxis
              dataKey="hour"
              tickFormatter={(h) => (h % 6 === 0 ? `${h}h` : '')}
              tick={{ fontSize: 12, fill: axisColor }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={(h) => `Hour ${h}:00`} />
            <Bar dataKey="value" radius={[5, 5, 0, 0]} isAnimationActive={false}>
              {chartData.map((entry, idx) => (
                <Cell
                  key={`hr-${idx}`}
                  fill={entry.hour >= 0 && entry.hour < 5 ? strokeColor : fillColor}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (chartType === 'comparison' || chartType === 'bar') {
    const key = chartType === 'comparison' ? 'name' : 'label';
    return (
      <div className="h-[175px] w-full min-w-[240px]">
        <ResponsiveContainer width="100%" height={175} minWidth={240}>
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 2 }}>
            <XAxis dataKey={key} tick={{ fontSize: 12, fill: axisColor }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="value" radius={[8, 8, 0, 0]} isAnimationActive={false}>
              {chartData.map((_, idx) => (
                <Cell key={`bar-${idx}`} fill={barShades[idx % barShades.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return null;
}
