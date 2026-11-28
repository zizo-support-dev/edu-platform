"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { Exam } from "@/lib/types";
import { Alert, Badge, Card, Empty, Loader } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

export default function StudentExamsPage() {
  const [items, setItems] = useState<Exam[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Exam[]>("/student/exams")
      .then(setItems)
      .catch((e) => setError(apiMessage(e)));
  }, []);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!items) return <Loader />;

  return (
    <Card title="الامتحانات" sub={`${items.length} امتحان`}>
      {items.length === 0 ? (
        <Empty icon="🧪" title="مفيش امتحانات متاحة" text="الامتحان يظهر هنا أول ما المعلم ينشره" />
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {items.map((e) => {
            const submitted = e.attempt?.status === "submitted";
            const inProgress = e.attempt?.status === "in_progress";
            const pct =
              submitted && e.attempt && e.attempt.total_marks > 0
                ? Math.round(((e.attempt.score ?? 0) / e.attempt.total_marks) * 100)
                : null;
            return (
              <div key={e.id} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 14 }}>
                <div className="between">
                  <div>
                    <div className="row" style={{ gap: 8 }}>
                      <b>{e.icon} {e.title}</b>
                      <Badge tone="info">{e.subject}</Badge>
                      {submitted ? <Badge tone="success">تم الأداء</Badge> : inProgress ? <Badge tone="warn">جاري</Badge> : e.is_open ? <Badge tone="success">متاح الآن</Badge> : <Badge>غير متاح</Badge>}
                    </div>
                    <div className="small muted" style={{ marginTop: 6 }}>
                      {e.questions_count} سؤال • الدرجة {e.total_marks} • المدة {e.duration_minutes} دقيقة • النجاح {e.pass_mark}%
                    </div>
                    <div className="small muted">
                      من {fmtDateTime(e.starts_at)} إلى {fmtDateTime(e.ends_at)}
                    </div>
                  </div>
                  <div style={{ textAlign: "center" }}>
                    {submitted ? (
                      <div>
                        <div style={{ fontSize: 20, fontWeight: 800 }}>{e.attempt?.score} من {e.attempt?.total_marks}</div>
                        <div className="small muted">{pct}%</div>
                      </div>
                    ) : null}
                    {submitted ? (
                      <Link className="btn btn-ghost btn-sm" href={`/student/exams/${e.id}`} style={{ marginTop: 6 }}>النتيجة</Link>
                    ) : (
                      <Link className="btn btn-primary btn-sm" href={`/student/exams/${e.id}`}>
                        {inProgress ? "كمّل الامتحان" : "ابدأ الامتحان"}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
