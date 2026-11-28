"use client";

import { Badge, Card, Empty, Progress } from "@/components/ui";

export type AttendanceData = {
  overall: { total: number; present: number; late: number; absent: number; excused: number; percent: number | null };
  subjects: { subject_id: number; subject: string; icon: string; percent: number | null; absent: number; total: number }[];
  recent: { date: string; status: string; note: string | null; subject: string | null }[];
};
const LABEL: Record<string, [string, "success" | "danger" | "warn" | "info"]> = { present: ["حاضر", "success"], absent: ["غائب", "danger"], late: ["متأخر", "warn"], excused: ["بعذر", "info"] };

export function AttendanceView({ data }: { data: AttendanceData }) {
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title="نسبة الحضور" sub={`${data.overall.total} يوم مسجل • غياب ${data.overall.absent} • تأخير ${data.overall.late}`}>
        <div style={{ fontSize: 28, fontWeight: 800 }}>{data.overall.percent !== null ? `${data.overall.percent}%` : "—"}</div>
        <Progress value={data.overall.percent ?? 0} />
        <div className="grid grid-3" style={{ marginTop: 14 }}>
          {data.subjects.map((s) => (
            <div key={s.subject_id}><div style={{ fontWeight: 600 }}>{s.icon} {s.subject}</div><div className="small muted">{s.percent !== null ? `${s.percent}%` : "لا يوجد"} • غياب {s.absent}</div><Progress value={s.percent ?? 0} /></div>
          ))}
        </div>
      </Card>
      <Card title="آخر التسجيلات">
        {data.recent.length === 0 ? <Empty title="مفيش تسجيلات" /> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>التاريخ</th><th>المادة</th><th>الحالة</th></tr></thead>
            <tbody>{data.recent.map((r, i) => <tr key={i}><td className="mono">{r.date}</td><td>{r.subject}</td><td><Badge tone={LABEL[r.status][1]}>{LABEL[r.status][0]}</Badge></td></tr>)}</tbody></table></div>
        )}
      </Card>
    </div>
  );
}

