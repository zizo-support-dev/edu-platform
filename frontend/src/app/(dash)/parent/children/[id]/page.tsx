"use client";

import { use, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { GradeBookRow } from "@/lib/types";
import { Alert, Badge, Card, Empty, Loader, Progress } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";
import { AttendanceView, type AttendanceData } from "@/components/AttendanceView";

type Overview = {
  student: { id: number; name: string; email: string };
  grades: GradeBookRow[];
  assignments: { id: number; title: string; subject: string | null; icon: string | null; due_at: string | null; max_score: number; status: string; score: number | null; feedback: string | null }[];
  attendance?: AttendanceData;
  exams: { id: number; title: string; subject: string | null; icon: string | null; starts_at: string | null; status: string; score: number | null; total_marks: number; passed: boolean | null }[];
};

const ASSIGN_STATUS: Record<string, [string, "success" | "warn" | "danger" | "info"]> = {
  graded: ["تم التصحيح", "success"], submitted: ["تم التسليم", "info"], pending: ["مطلوب", "warn"], missing: ["فات الموعد", "danger"],
};

export default function ChildPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Overview>(`/parent/children/${id}`).then(setData).catch((e) => setError(apiMessage(e))); }, [id]);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!data) return <Loader />;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title={data.student.name} sub={data.student.email}>
        {data.grades.length === 0 ? <Empty icon="🏆" title="مفيش مواد" /> : (
          <div className="grid grid-3">
            {data.grades.map((g) => (
              <div key={g.subject_id}>
                <div style={{ fontWeight: 700 }}>{g.icon} {g.subject}</div>
                <div className="small muted">{g.overall_percent !== null ? `${g.overall_percent}%` : "لا توجد درجات"}</div>
                <Progress value={g.overall_percent ?? 0} />
              </div>
            ))}
          </div>
        )}
      </Card>

      {data.attendance ? <AttendanceView data={data.attendance} /> : null}

      <Card title="الواجبات">
        {data.assignments.length === 0 ? <Empty title="مفيش واجبات" /> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>الواجب</th><th>المادة</th><th>الموعد</th><th>الحالة</th><th>الدرجة</th></tr></thead>
            <tbody>{data.assignments.map((a) => (
              <tr key={a.id}><td>{a.title}</td><td>{a.icon} {a.subject}</td><td className="small">{fmtDateTime(a.due_at)}</td>
                <td><Badge tone={ASSIGN_STATUS[a.status][1]}>{ASSIGN_STATUS[a.status][0]}</Badge></td>
                <td className="mono">{a.score !== null ? `${a.score} من ${a.max_score}` : "—"}</td></tr>
            ))}</tbody></table></div>
        )}
      </Card>

      <Card title="الامتحانات">
        {data.exams.length === 0 ? <Empty title="مفيش امتحانات" /> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>الامتحان</th><th>المادة</th><th>الموعد</th><th>النتيجة</th></tr></thead>
            <tbody>{data.exams.map((e) => (
              <tr key={e.id}><td>{e.title}</td><td>{e.icon} {e.subject}</td><td className="small">{fmtDateTime(e.starts_at)}</td>
                <td>{e.score !== null ? <>{e.score} من {e.total_marks} {e.passed ? <Badge tone="success">ناجح</Badge> : <Badge tone="danger">راسب</Badge>}</> : <Badge>{e.status === "not_taken" ? "لم يؤدّ" : "قيد الحل"}</Badge>}</td></tr>
            ))}</tbody></table></div>
        )}
      </Card>
    </div>
  );
}
