'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

const data = [
  { month: 'Jul', revenue: 12000, expenses: 8500 },
  { month: 'Aug', revenue: 14500, expenses: 9200 },
  { month: 'Sep', revenue: 13800, expenses: 8800 },
  { month: 'Oct', revenue: 16200, expenses: 10100 },
  { month: 'Nov', revenue: 15500, expenses: 9800 },
  { month: 'Dec', revenue: 18000, expenses: 11200 },
];

export function DashboardChart() {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
        <YAxis
          stroke="#94a3b8"
          fontSize={12}
          tickFormatter={(v) => `£${(v / 1000).toFixed(0)}k`}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            borderRadius: '8px',
            color: '#fff',
          }}
          formatter={(value: number) =>
            `£${value.toLocaleString()}`
          }
        />
        <Legend />
        <Bar
          dataKey="revenue"
          fill="#10b981"
          radius={[4, 4, 0, 0]}
          name="Revenue"
        />
        <Bar
          dataKey="expenses"
          fill="#ef4444"
          radius={[4, 4, 0, 0]}
          name="Expenses"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
