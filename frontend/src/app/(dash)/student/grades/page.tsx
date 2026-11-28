"use client";

import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { GradeBookRow } from "@/lib/types";
import { Alert, Badge, Card, Empty, Loader, Progress } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

export default function StudentGradesPage() {
  const [rows, setRows] = useState<GradeBookRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<GradeBookRow[]>("/student/grades")
      .then(setRows)
      .catch((e) => setError(apiMessage(e)));
  }, []);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!rows) return <Loader />;

  return (
    <>
      {rows.length === 0 ? (
        <Card title="درجاتي">
          <Empty icon="🏆" title="مفيش مواد مسجلة" />
        </Card>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {rows.map((row) => (
            <Card key={row.subject_id} title={`${row.icon} ${row.subject}`} sub={`الواجبات: ${row.homework.graded}/${row.homework.total} مصححة • الامتحانات: ${row.exams.taken}`}>
              <div className="grid grid-3" style={{ marginBottom: 12 }}>
                <div>
                  <div className="small muted">الواجبات</div>
                  <div style={{ fontWeight: 700 }}>{row.homework.percent !== null ? `${row.homework.percent}%` : "—"}</div>
                  <Progress value={row.homework.percent ?? 0} />
                </div>
                <div>
                  <div className="small muted">الامتحانات</div>
                  <div style={{ fontWeight: 700 }}>{row.exams.average_percent !== null ? `${row.exams.average_percent}%` : "—"}</div>
                  <Progress value={row.exams.average_percent ?? 0} />
                </div>
                <div>
                  <div className="small muted">التقدير العام</div>
                  <div style={{ fontWeight: 800, fontSize: 20 }}>
                    {row.overall_percent !== null ? `${row.overall_percent}%` : "—"}
                  </div>
                  {row.overall_percent !== null ? (
                    <Badge tone={row.overall_percent >= 85 ? "success" : row.overall_percent >= 60 ? "warn" : "danger"}>
                      {row.overall_percent >= 85 ? "ممتاز" : row.overall_percent >= 75 ? "جيد جداً" : row.overall_percent >= 60 ? "جيد" : "يحتاج تحسين"}
                    </Badge>
                  ) : null}
                </div>
              </div>

              {row.items.length === 0 ? (
                <div className="small muted">مفيش درجات في المادة دي لسه</div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>العنصر</th>
                        <th>النوع</th>
                        <th>الدرجة</th>
                        <th>التاريخ</th>
                        <th>ملاحظة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {row.items.map((item, i) => (
                        <tr key={i}>
                          <td>{item.title}</td>
                          <td>{item.type === "exam" ? <Badge tone="info">امتحان</Badge> : <Badge>واجب</Badge>}</td>
                          <td className="mono">{item.score !== null ? `${item.score} من ${item.max_score}` : "—"}</td>
                          <td className="small">{fmtDateTime(item.graded_at)}</td>
                          <td className="small muted">{item.feedback ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
