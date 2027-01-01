import { useState, useEffect, type ReactNode } from "react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { fetchAnalyticsSummary, dayKey, TRACKED_SECTIONS, type AnalyticsSummary } from "../../hooks/useAnalytics";
import { AdminSectionHeader, AdminCard } from "./AdminUI";

const COLORS = {
  gold: "#e9a23b",
  panel: "#0e0e14",
  text: "#f2eee4",
  mute: "#9b98a3",
  grid: "rgba(255,255,255,0.06)",
};
const SLICES = ["#e9a23b", "#7c8cff", "#4fd1a5", "#f27d8f", "#c59bff", "#9b98a3"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const RANGES = [7, 30, 90];

const tooltip = {
  contentStyle: { backgroundColor: COLORS.panel, border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, fontSize: 12 },
  labelStyle: { color: COLORS.mute },
  itemStyle: { color: COLORS.text },
};
const axisTick = { fill: COLORS.mute, fontSize: 11 };

function Panel({ title, action, className, children }: { title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <AdminCard className={`min-w-0 ${className ?? ""}`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold">{title}</h3>
        {action}
      </div>
      {children}
    </AdminCard>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="grid h-full min-h-32 place-items-center px-6 text-center text-[13px] text-mute">{children}</div>;
}

function Donut({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  if (!total) return <Empty>No visits recorded yet.</Empty>;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="h-36 w-36 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={44} outerRadius={68} paddingAngle={data.length > 1 ? 3 : 0} stroke="none">
              {data.map((d, i) => <Cell key={d.name} fill={SLICES[i % SLICES.length]} />)}
            </Pie>
            <Tooltip {...tooltip} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="min-w-36 flex-1 space-y-2.5">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center gap-2.5 text-[13px] text-cream">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: SLICES[i % SLICES.length] }} />
            <span className="flex-1 capitalize">{d.name}</span>
            <span className="font-mono text-[11px] text-mute">{d.value} · {Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Columns({ data }: { data: { name: string; views: number }[] }) {
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
          <CartesianGrid stroke={COLORS.grid} vertical={false} />
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={axisTick} />
          <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={axisTick} />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} {...tooltip} />
          <Bar dataKey="views" fill={COLORS.gold} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AdminAnalytics() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState(30);

  useEffect(() => {
    fetchAnalyticsSummary()
      .then(setData)
      .catch((err) => console.error("Failed to load analytics:", err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-10 text-center text-[13px] text-mute">Loading analytics…</div>;
  if (!data) return <div className="p-10 text-center text-[13px] text-red-300">Failed to load analytics.</div>;

  /* one point per day, including days with no visits */
  const trend = Array.from({ length: range }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (range - 1 - i));
    return { day: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), views: data.dailyViews[dayKey(d)] || 0 };
  });
  const rangeTotal = trend.reduce((sum, d) => sum + d.views, 0);

  const sections = TRACKED_SECTIONS.map((s) => ({ name: s.label, views: data.sectionViews[s.id] || 0 }));
  const hasSections = sections.some((s) => s.views > 0);

  const toSlices = (record: Record<string, number>) =>
    Object.entries(record)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

  const referrers = toSlices(data.referrers).slice(0, 8);
  const topReferrer = referrers[0]?.value || 1;

  return (
    <div>
      <AdminSectionHeader title="Visitor Analytics" description="Track how people interact with your portfolio." />

      {/* Top metrics */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Total Views", value: data.totalPageViews },
          { label: "This Month", value: data.monthPageViews },
          { label: "This Week", value: data.weekPageViews },
          { label: "Today", value: data.todayPageViews },
        ].map((m) => (
          <AdminCard key={m.label} className="p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-mute">{m.label}</p>
            <p className="mt-2 font-display text-4xl font-light text-cream">{m.value}</p>
          </AdminCard>
        ))}
      </div>

      <div className="grid gap-6">
        <Panel
          title={`Views over time · ${rangeTotal} in ${range} days`}
          action={
            <div className="flex gap-1">
              {RANGES.map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  aria-pressed={range === r}
                  className={`cursor-pointer rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${range === r ? "bg-gold text-ink" : "text-mute hover:text-cream"}`}
                >
                  {r}d
                </button>
              ))}
            </div>
          }
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS.gold} stopOpacity={0.45} />
                    <stop offset="100%" stopColor={COLORS.gold} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={COLORS.grid} vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={axisTick} minTickGap={24} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={axisTick} />
                <Tooltip {...tooltip} />
                <Area type="monotone" dataKey="views" stroke={COLORS.gold} strokeWidth={2} fill="url(#viewsFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Most Viewed Sections">
            <div className="h-80 w-full">
              {hasSections ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sections} layout="vertical" margin={{ top: 0, right: 12, left: 12, bottom: 0 }}>
                    <XAxis type="number" hide allowDecimals={false} />
                    <YAxis dataKey="name" type="category" width={108} interval={0} axisLine={false} tickLine={false} tick={axisTick} />
                    <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} {...tooltip} />
                    <Bar dataKey="views" fill={COLORS.gold} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Empty>No section views recorded yet. They are counted from new visits as people scroll.</Empty>
              )}
            </div>
          </Panel>

          <Panel title="Top Referrers">
            {referrers.length ? (
              <ul className="space-y-3.5">
                {referrers.map((r) => (
                  <li key={r.name}>
                    <div className="mb-1.5 flex items-center justify-between gap-4">
                      <span className="truncate text-[13px] text-cream">{r.name}</span>
                      <span className="shrink-0 font-mono text-[11px] text-mute">{r.value}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.06]">
                      <div className="h-full rounded-full bg-gold" style={{ width: `${(r.value / topReferrer) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No visits recorded yet.</Empty>
            )}
          </Panel>

          <Panel title="Devices">
            <Donut data={toSlices(data.devices)} />
          </Panel>
          <Panel title="Browsers">
            <Donut data={toSlices(data.browsers)} />
          </Panel>

          <Panel title="Views by hour of day">
            <Columns data={data.hourlyViews.map((views, h) => ({ name: `${h}h`, views }))} />
          </Panel>
          <Panel title="Views by day of week">
            <Columns data={data.weekdayViews.map((views, d) => ({ name: WEEKDAYS[d], views }))} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
