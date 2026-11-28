"use client";

import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { GradeBookRow } from "@/lib/types";
import { Alert, Card, Loader } from "@/components/ui";

const grade = (p: number | null) => (p === null ? "—" : p >= 85 ? "ممتاز" : p >= 75 ? "جيد جداً" : p >= 60 ? "جيد" : "يحتاج تحسين");

export default function TranscriptPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<GradeBookRow[] | null>(null);
  const [school, setSchool] = useState("منصة التعليم");
  const [error, setError] = useState("");

  useEffect(() => {
    api<GradeBookRow[]>("/student/grades").then(setRows).catch((e) => setError(apiMessage(e)));
    api<{ school_name: string }>("/settings").then((s) => setSchool(s.school_name)).catch(() => {});
  }, []);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!rows) return <Loader />;
  const scored = rows.filter((r) => r.overall_percent !== null);
  const avg = scored.length ? Math.round(scored.reduce((a, r) => a + (r.overall_percent ?? 0), 0) / scored.length) : null;

  return (
    <div className="stack">
      <div className="no-print"><button className="btn btn-primary" onClick={() => window.print()}>🖨️ طباعة / حفظ PDF</button></div>
      <Card title={`${school} — كشف الدرجات`} sub={`الطالب: ${user?.name ?? ""} • ${new Date().toLocaleDateString("ar-EG")}`}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>المادة</th><th>الواجبات</th><th>الامتحانات</th><th>الإجمالي</th><th>التقدير</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.subject_id}>
                  <td>{r.icon} {r.subject}</td>
                  <td>{r.homework.percent !== null ? `${r.homework.percent}%` : "—"}</td>
                  <td>{r.exams.average_percent !== null ? `${r.exams.average_percent}%` : "—"}</td>
                  <td>{r.overall_percent !== null ? `${r.overall_percent}%` : "—"}</td>
                  <td>{grade(r.overall_percent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 12, fontWeight: 800 }}>المعدل العام: {avg !== null ? `${avg}% (${grade(avg)})` : "—"}</div>
      </Card>
      {avg !== null && avg >= 60 ? (
        <div style={{ border: "4px double #b8860b", borderRadius: 16, padding: 32, textAlign: "center", background: "#fffdf5" }}>
          <div style={{ fontSize: 14, color: "#8a6d00" }}>{school}</div>
          <div style={{ fontSize: 28, fontWeight: 800, margin: "8px 0" }}>🏅 شهادة تقدير</div>
          <div>تشهد المنصة بأن الطالب</div>
          <div style={{ fontSize: 24, fontWeight: 800, margin: "8px 0" }}>{user?.name}</div>
          <div>حقق معدلاً عاماً {avg}% بتقدير {grade(avg)}</div>
        </div>
      ) : null}
    </div>
  );
}
