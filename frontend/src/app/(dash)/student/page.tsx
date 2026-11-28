"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { StudentDashboard } from "@/lib/types";
import { Alert, Badge, Card, Empty, Loader, Stat } from "@/components/ui";
import { fmtDateTime, timeLeft } from "@/lib/format";

export default function StudentDashboardPage() {
  const [data, setData] = useState<StudentDashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<StudentDashboard>("/student/dashboard")
      .then(setData)
      .catch((e) => setError(apiMessage(e)));
  }, []);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!data) return <Loader />;

  const c = data.counters;

  return (
    <>
      <div className="grid grid-4 section">
        <Stat label="موادي" value={c.subjects ?? 0} icon="📚" />
        <Stat label="واجبات مستنية" value={c.pending_assignments ?? 0} icon="📝" tone="amber" />
        <Stat label="امتحانات متاحة" value={c.exams_available ?? 0} icon="🧪" tone="red" />
        <Stat label="متوسطك" value={c.average_percent !== null && c.average_percent !== undefined ? `${c.average_percent}%` : "—"} icon="🏆" tone="green" />
      </div>

      <div className="grid grid-2 section">
        <Card title="واجبات لازم تسلّمها" action={<Link href="/student/assignments" className="btn btn-ghost btn-sm">كل الواجبات</Link>}>
          {data.pending_assignments.length === 0 ? (
            <Empty icon="✅" title="مفيش واجبات متأخرة" />
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {data.pending_assignments.map((a) => (
                <div key={a.id} className="between" style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "10px 12px" }}>
                  <div>
                    <b>{a.icon} {a.title}</b>
                    <div className="small muted">{a.subject} • {timeLeft(a.due_at)}</div>
                  </div>
                  <Link className="btn btn-primary btn-sm" href="/student/assignments">تسليم</Link>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="امتحانات قادمة" action={<Link href="/student/exams" className="btn btn-ghost btn-sm">كل الامتحانات</Link>}>
          {data.upcoming_exams.length === 0 ? (
            <Empty icon="🧪" title="مفيش امتحانات متاحة" />
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {data.upcoming_exams.map((e) => (
                <div key={e.id} className="between" style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "10px 12px" }}>
                  <div>
                    <b>{e.icon} {e.title}</b>
                    <div className="small muted">{e.subject} • {fmtDateTime(e.starts_at)} • {e.duration_minutes} دقيقة</div>
                  </div>
                  <Link className="btn btn-primary btn-sm" href={`/student/exams/${e.id}`}>ابدأ</Link>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-2">
        <Card title="آخر درجاتي" action={<Link href="/student/grades" className="btn btn-ghost btn-sm">دفتر الدرجات</Link>}>
          {data.recent_grades.length === 0 ? (
            <Empty icon="🏆" title="مفيش درجات لسه" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>الواجب</th>
                    <th>المادة</th>
                    <th>الدرجة</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_grades.map((g) => (
                    <tr key={g.id}>
                      <td>{g.assignment}</td>
                      <td className="small muted">{g.icon} {g.subject}</td>
                      <td><Badge tone="success">{g.score} من {g.max_score}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="حصص مباشرة قادمة" action={<Link href="/student/live" className="btn btn-ghost btn-sm">كل الحصص</Link>}>
          {data.upcoming_sessions.length === 0 ? (
            <Empty icon="🎥" title="مفيش حصص قادمة" />
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {data.upcoming_sessions.map((s) => (
                <div key={s.id} className="between" style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "10px 12px" }}>
                  <div>
                    <b>{s.icon} {s.title}</b>
                    <div className="small muted">{s.subject} • {fmtDateTime(s.starts_at)}</div>
                  </div>
                  <a className="btn btn-primary btn-sm" href={s.meeting_url} target="_blank" rel="noreferrer">دخول</a>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
