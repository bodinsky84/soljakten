import { AreaChart, Area, ResponsiveContainer, Tooltip } from 'recharts';

interface SunChartPoint { name: string; prob: number }
interface Props { data: SunChartPoint[] }

// Lazy-loaded chart: håller recharts-vendorn (~318 KB) utanför initial bundle.
// Default-export krävs för React.lazy().
export default function SunChart({ data }: Props) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data}>
        <defs>
          <linearGradient id="colorProb" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
          </linearGradient>
        </defs>
        <Tooltip
          contentStyle={{
            borderRadius: '16px',
            border: 'none',
            boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
            fontSize: '10px',
            fontWeight: 'bold',
          }}
        />
        <Area type="monotone" dataKey="prob" stroke="#f97316" strokeWidth={4} fillOpacity={1} fill="url(#colorProb)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
