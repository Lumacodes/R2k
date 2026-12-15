import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

interface BudgetChartProps {
  transportInr: number;
  entryFeesInr: number;
  foodAndLocalInr: number;
  budgetLimitInr: number;
}

export function BudgetChart({
  transportInr,
  entryFeesInr,
  foodAndLocalInr,
  budgetLimitInr,
}: BudgetChartProps) {
  const spent = transportInr + entryFeesInr + foodAndLocalInr;
  const remaining = Math.max(0, budgetLimitInr - spent);

  const data = [
    { name: 'Transit', value: Math.max(1, transportInr), color: 'var(--crayon-blue)' },
    { name: 'Food & Local', value: Math.max(1, foodAndLocalInr), color: 'var(--crayon-amber)' },
    ...(entryFeesInr > 0
      ? [{ name: 'Entry Fees', value: entryFeesInr, color: 'var(--crayon-plum)' }]
      : []),
    ...(remaining > 0
      ? [{ name: 'Headroom', value: remaining, color: 'var(--crayon-green)' }]
      : []),
  ];

  return (
    <div className="flex items-center gap-3">
      <div className="h-20 w-20 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              innerRadius={24}
              outerRadius={36}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => [`₹${value ?? 0}`, '']}
              contentStyle={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-default)',
                borderRadius: '8px',
                fontSize: '11px',
                padding: '4px 8px',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
        {data.map((item) => (
          <div key={item.name} className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="truncate text-[var(--text-secondary)]">{item.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
