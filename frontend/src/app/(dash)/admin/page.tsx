"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { AdminDashboard } from "@/lib/types";
import { Alert, Badge, Card, Empty, Loader, Stat } from "@/components/ui";

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<AdminDashboard>("/admin/dashboard")
      .then(setData)
      .catch((e) => setError(apiMessage(e)));
  }, []);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!data) return <Loader />;

  const c = data.counters;

  return (
    <>
      <div className="grid grid-4 section">
        <Stat label="الطلاب" value={c.students ?? 0} icon="🎒" hint={`${c.active_users ?? 0} حساب نشط`} />
        <Stat label="المعلمون" value={c.teachers ?? 0} icon="👨‍🏫" tone="green" />
        <Stat label="المواد" value={c.subjects ?? 0} icon="📚" tone="amber" hint={`${c.admins ?? 0} أدمن + ${c.system_admins ?? 0} مدير نظام`} />
        <Stat label="بانتظار التصحيح" value={c.pending_grading ?? 0} icon="⏳" tone="red" hint={`${c.submissions ?? 0} تسليم إجمالي`} />
      </div>

      <div className="grid grid-4 section">
        <Stat label="الواجبات" value={c.assignments ?? 0} icon="📝" />
        <Stat label="الامتحانات" value={c.exams ?? 0} icon="🧪" tone="green" />
        <Stat label="محاولات الامتحانات" value={c.exam_attempts ?? 0} icon="✅" tone="amber" />
        <Stat label="الحصص المباشرة" value={c.live_sessions ?? 0} icon="🎥" tone="red" />
      </div>

      <div className="grid grid-2">
        <Card
          title="المواد الدراسية"
          sub="نظرة سريعة على كل مادة"
          action={<Link href="/admin/subjects" className="btn btn-ghost btn-sm">إدارة المواد</Link>}
        >
          {data.subjects.length === 0 ? (
            <Empty title="لا توجد مواد بعد" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>المادة</th>
                    <th>الطلاب</th>
                    <th>المعلمون</th>
                    <th>واجبات</th>
                    <th>امتحانات</th>
                  </tr>
                </thead>
                <tbody>
                  {data.subjects.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <span style={{ marginInlineEnd: 6 }}>{s.icon}</span>
                        <b>{s.name}</b>
                      </td>
                      <td className="mono">{s.students_count}</td>
                      <td className="mono">{s.teachers_count}</td>
                      <td className="mono">{s.assignments_count}</td>
                      <td className="mono">{s.exams_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card
          title="أحدث الحسابات"
          sub="آخر من انضم للمنصة"
          action={<Link href="/admin/users" className="btn btn-ghost btn-sm">إدارة المستخدمين</Link>}
        >
          {data.recent_users.length === 0 ? (
            <Empty title="لا يوجد مستخدمون" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>الاسم</th>
                    <th>الدور</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.name}</div>
                        <div className="small muted" dir="ltr" style={{ textAlign: "right" }}>{u.email}</div>
                      </td>
                      <td>
                        <Badge tone={u.role === "student" ? "info" : u.role === "teacher" ? "success" : "warn"}>{u.role_label}</Badge>
                      </td>
                      <td>{u.is_active ? <Badge tone="success">نشط</Badge> : <Badge tone="danger">موقوف</Badge>}</td>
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
