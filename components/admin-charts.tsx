"use client";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
type Pt = { name: string; value: number };
export type Analytics = { by_day: { day: string; lost: number; found: number }[]; by_category: Pt[]; by_status: Pt[]; lost: number; found: number };
const COLORS = ["#7c6fe0", "#2575fc", "#22d3ee", "#10b981", "#f59e0b", "#ef4444", "#8b8b9c"];
const axis = { fontSize: 10, fill: "var(--muted-fg)" };
const tooltip = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  color: "var(--text)",
  fontSize: 12,
};
const box = (title: string, child: React.ReactNode) => <Card><CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader><CardContent><div className="h-64" role="img" aria-label={title}>{child}</div></CardContent></Card>;
export function AdminCharts({ a }: { a: Analytics }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {box("Lost vs found", <ResponsiveContainer><PieChart><Pie data={[{ name: "Lost", value: a.lost }, { name: "Found", value: a.found }]} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} stroke="var(--surface)"><Cell fill="#7c6fe0" /><Cell fill="#2575fc" /></Pie><Tooltip contentStyle={tooltip} /><Legend wrapperStyle={{ color: "var(--text)" }} /></PieChart></ResponsiveContainer>)}
      {box("Reports over time (30 days)", <ResponsiveContainer><LineChart data={a.by_day}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="day" tick={axis} interval={4} /><YAxis allowDecimals={false} tick={axis} /><Tooltip contentStyle={tooltip} /><Legend wrapperStyle={{ color: "var(--text)" }} /><Line dataKey="lost" stroke="#7c6fe0" dot={false} strokeWidth={2} /><Line dataKey="found" stroke="#2575fc" dot={false} strokeWidth={2} /></LineChart></ResponsiveContainer>)}
      {box("Popular categories", <ResponsiveContainer><BarChart data={a.by_category}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="name" tick={axis} /><YAxis allowDecimals={false} tick={axis} /><Tooltip contentStyle={tooltip} /><Bar dataKey="value" fill="#7c6fe0" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>)}
      {box("Outstanding reports by status", <ResponsiveContainer><BarChart data={a.by_status} layout="vertical"><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis type="number" allowDecimals={false} tick={axis} /><YAxis type="category" dataKey="name" width={130} tick={axis} /><Tooltip contentStyle={tooltip} /><Bar dataKey="value" radius={[0, 6, 6, 0]}>{a.by_status.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer>)}
    </div>
  );
}
