"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { TeacherDashboard } from "@/lib/types";
import { Alert, Card, Empty, Loader, Stat } from "@/components/ui";
import { fmtDateTime, timeLeft } from "@/lib/format";

export default function TeacherDashboardPage() {
  const [data, setData] = useState<TeacherDashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<TeacherDashboard>("/teacher/dashboard")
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
        <Stat label="طلابي" value={c.students ?? 0} icon="🎒" tone="green" />
        <Stat label="بانتظار التصحيح" value={c.pending_grading ?? 0} icon="⏳" tone="amber" />
        <Stat label="امتحانات" value={c.exams ?? 0} icon="🧪" tone="red" />
      </div>

      <div className="grid grid-2">
        <Card title="موادي" sub="المواد اللي بتدرّسها" action={<Link href="/teacher/assignments" className="btn btn-ghost btn-sm">الواجبات</Link>}>
          {data.subjects.length === 0 ? (
            <Empty title="مفيش مواد مسندة ليك" text="كلّم الأدمن يضيفك على المواد" />
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {data.subjects.map((s) => (
                <div key={s.id} className="between" style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "10px 12px" }}>
                  <div className="row" style={{ gap: 8 }}>
                    <span style={{ fontSize: 18 }}>{s.icon}</span>
                    <b>{s.name}</b>
                  </div>
                  <span className="small muted">{s.students_count} طالب</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="الحصص القادمة" sub="الحصص المباشرة المجدولة" action={<Link href="/teacher/live" className="btn btn-ghost btn-sm">إدارة الحصص</Link>}>
          {data.upcoming_sessions.length === 0 ? (
            <Empty icon="🎥" title="مفيش حصص مجدولة" />
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {data.upcoming_sessions.map((s) => (
                <div key={s.id} className="between" style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "10px 12px" }}>
                  <div>
                    <b>{s.title}</b>
                    <div className="small muted">{s.subject} • {fmtDateTime(s.starts_at)}</div>
                  </div>
                  <a className="btn btn-ghost btn-sm" href={s.meeting_url} target="_blank" rel="noreferrer">دخول</a>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="section" style={{ marginTop: 16 }}>
        <Card title="تسليمات محتاجة تصحيح" sub="أحدث تسليمات الطلاب">
          {data.pending_submissions.length === 0 ? (
            <Empty icon="✅" title="مفيش تسليمات بانتظارك" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>الطالب</th>
                    <th>الواجب</th>
                    <th>المادة</th>
                    <th>وقت التسليم</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.pending_submissions.map((p) => (
                    <tr key={p.id}>
                      <td><b>{p.student}</b></td>
                      <td>{p.assignment}</td>
                      <td className="small muted">{p.subject}</td>
                      <td className="small">{timeLeft(p.submitted_at)}</td>
                      <td>
                        <Link className="btn btn-ghost btn-sm" href="/teacher/assignments">تصحيح</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
