"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { Assignment, SubmissionRow } from "@/lib/types";
import { Alert, Badge, Card, Empty, Field, Loader, Modal, Progress } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

type Payload = { assignment: Assignment; rows: SubmissionRow[] };

export default function AssignmentSubmissionsPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [grading, setGrading] = useState<SubmissionRow | null>(null);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await api<Payload>(`/teacher/assignments/${id}/submissions`);
      setData(res);
    } catch (e) {
      setError(apiMessage(e));
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const openGrade = (row: SubmissionRow) => {
    setGrading(row);
    setScore(row.score !== null ? String(row.score) : "");
    setFeedback(row.feedback ?? "");
  };

  const saveGrade = async () => {
    if (!grading || grading.submission_id === null) return;
    setSaving(true);
    setError("");
    try {
      await api(`/teacher/submissions/${grading.submission_id}/grade`, {
        method: "POST",
        body: { score: Number(score), feedback },
      });
      setNotice(`تم حفظ درجة ${grading.student}`);
      setGrading(null);
      await load();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (error) return <Alert type="error">{error}</Alert>;
  if (!data) return <Loader />;

  const graded = data.rows.filter((r) => r.status === "graded").length;
  const pending = data.rows.filter((r) => r.status === "pending").length;
  const missing = data.rows.filter((r) => r.status === "missing").length;
  const total = data.rows.length || 1;

  return (
    <>
      {notice ? <Alert type="success">{notice}</Alert> : null}

      <Card
        title={data.assignment.title}
        sub={`${data.assignment.subject} • الدرجة من ${data.assignment.max_score} • آخر موعد ${fmtDateTime(data.assignment.due_at)}`}
        action={<Link href="/teacher/assignments" className="btn btn-ghost btn-sm">رجوع</Link>}
        className="section"
      >
        {data.assignment.description ? <p style={{ marginTop: 0 }}>{data.assignment.description}</p> : null}
        <div className="row" style={{ gap: 8 }}>
          <Badge tone="success">{graded} مصحح</Badge>
          <Badge tone="warn">{pending} بانتظار التصحيح</Badge>
          <Badge tone="danger">{missing} لم يسلّم</Badge>
        </div>
        <div style={{ marginTop: 12 }}>
          <Progress value={(graded / total) * 100} />
          <div className="small muted" style={{ marginTop: 6 }}>{Math.round((graded / total) * 100)}% تم تصحيحه</div>
        </div>
      </Card>

      <Card title="تسليمات الطلاب">
        {data.rows.length === 0 ? (
          <Empty title="مفيش طلاب مسجلين في المادة" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>الطالب</th>
                  <th>الحالة</th>
                  <th>وقت التسليم</th>
                  <th>الإجابة</th>
                  <th>الدرجة</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.student_id}>
                    <td>
                      <b>{r.student}</b>
                      <div className="small muted" dir="ltr" style={{ textAlign: "right" }}>{r.email}</div>
                    </td>
                    <td>
                      {r.status === "graded" ? <Badge tone="success">مصحح</Badge> : r.status === "pending" ? <Badge tone="warn">بانتظار التصحيح</Badge> : <Badge tone="danger">لم يسلّم</Badge>}
                      {r.is_late ? <div style={{ marginTop: 4 }}><Badge tone="danger">متأخر</Badge></div> : null}
                    </td>
                    <td className="small">{fmtDateTime(r.submitted_at)}</td>
                    <td className="small" style={{ maxWidth: 260 }}>
                      {r.content ? <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.content}</div> : <span className="muted">—</span>}
                      {r.file_url ? <a className="small" href={r.file_url} target="_blank" rel="noreferrer">📎 الملف</a> : null}
                    </td>
                    <td className="mono">{r.score !== null ? `${r.score} من ${data.assignment.max_score}` : "—"}</td>
                    <td>
                      {r.submission_id ? (
                        <button className="btn btn-primary btn-sm" onClick={() => openGrade(r)}>
                          {r.status === "graded" ? "تعديل الدرجة" : "تصحيح"}
                        </button>
                      ) : (
                        <span className="small muted">لا يوجد تسليم</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={grading !== null}
        title={`تصحيح — ${grading?.student ?? ""}`}
        onClose={() => setGrading(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setGrading(null)}>إلغاء</button>
            <button className="btn btn-primary" onClick={saveGrade} disabled={saving || score === ""}>
              {saving ? "جاري الحفظ..." : "حفظ الدرجة"}
            </button>
          </>
        }
      >
        {grading?.content ? (
          <div style={{ background: "var(--surface-2)", borderRadius: 10, padding: 12, marginBottom: 14, whiteSpace: "pre-wrap" }}>
            {grading.content}
          </div>
        ) : null}
        {grading?.file_url ? (
          <p><a href={grading.file_url} target="_blank" rel="noreferrer">📎 فتح ملف الطالب</a></p>
        ) : null}
        <Field label={`الدرجة (من ${data.assignment.max_score})`}>
          <input className="input" type="number" min={0} max={data.assignment.max_score} step="0.5" value={score} onChange={(e) => setScore(e.target.value)} />
        </Field>
        <Field label="ملاحظة للطالب (اختياري)">
          <textarea className="textarea" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
        </Field>
      </Modal>
    </>
  );
}
