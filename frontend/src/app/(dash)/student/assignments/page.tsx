"use client";

import { useCallback, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { Assignment } from "@/lib/types";
import { Alert, Badge, Card, Empty, Field, Loader, Modal } from "@/components/ui";
import { fmtDateTime, isOverdue, timeLeft } from "@/lib/format";

export default function StudentAssignmentsPage() {
  const [items, setItems] = useState<Assignment[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "done">("all");
  const [target, setTarget] = useState<Assignment | null>(null);
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<Assignment[]>("/student/assignments");
      setItems(res);
    } catch (e) {
      setError(apiMessage(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openSubmit = (a: Assignment) => {
    setTarget(a);
    setContent(a.submission?.content ?? "");
    setFile(null);
  };

  const submit = async () => {
    if (!target) return;
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      if (content) fd.append("content", content);
      if (file) fd.append("file", file);
      await api(`/student/assignments/${target.id}/submit`, { method: "POST", formData: fd });
      setNotice("تم تسليم الواجب");
      setTarget(null);
      await load();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (!items) return error ? <Alert type="error">{error}</Alert> : <Loader />;

  const visible = items.filter((a) => {
    if (filter === "pending") return !a.submission;
    if (filter === "done") return !!a.submission;
    return true;
  });

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}
      {notice ? <Alert type="success">{notice}</Alert> : null}

      <Card
        title="واجباتي"
        sub={`${items.length} واجب`}
        action={
          <div className="row" style={{ gap: 6 }}>
            <button className={"btn btn-sm " + (filter === "all" ? "btn-primary" : "btn-ghost")} onClick={() => setFilter("all")}>الكل</button>
            <button className={"btn btn-sm " + (filter === "pending" ? "btn-primary" : "btn-ghost")} onClick={() => setFilter("pending")}>لسه</button>
            <button className={"btn btn-sm " + (filter === "done" ? "btn-primary" : "btn-ghost")} onClick={() => setFilter("done")}>سلّمت</button>
          </div>
        }
      >
        {visible.length === 0 ? (
          <Empty icon="📝" title="مفيش واجبات هنا" />
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {visible.map((a) => (
              <div key={a.id} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 14 }}>
                <div className="between">
                  <div>
                    <div className="row" style={{ gap: 8 }}>
                      <b>{a.icon} {a.title}</b>
                      <Badge tone="info">{a.subject}</Badge>
                      {a.submission?.is_graded ? <Badge tone="success">{a.submission.score} من {a.max_score}</Badge> : a.submission ? <Badge tone="warn">بانتظار التصحيح</Badge> : null}
                      {a.submission?.is_late ? <Badge tone="danger">متأخر</Badge> : null}
                    </div>
                    {a.description ? <p className="small" style={{ margin: "6px 0 0" }}>{a.description}</p> : null}
                    <div className="small muted" style={{ marginTop: 6 }}>
                      آخر موعد: {fmtDateTime(a.due_at)} {a.due_at ? (isOverdue(a.due_at) ? "• انتهى الوقت" : `• ${timeLeft(a.due_at)}`) : ""}
                    </div>
                    {a.attachment_url ? <a className="small" href={a.attachment_url} target="_blank" rel="noreferrer">📎 ملف الواجب</a> : null}
                    {a.submission?.feedback ? (
                      <div className="small" style={{ marginTop: 6, background: "var(--success-soft)", padding: "8px 10px", borderRadius: 8 }}>
                        ملاحظة المعلم: {a.submission.feedback}
                      </div>
                    ) : null}
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    {a.submission?.file_url ? <a className="btn btn-ghost btn-sm" href={a.submission.file_url} target="_blank" rel="noreferrer">ملفي</a> : null}
                    <button className="btn btn-primary btn-sm" onClick={() => openSubmit(a)} disabled={!!a.submission?.is_graded}>
                      {a.submission ? (a.submission.is_graded ? "تم التصحيح" : "تعديل التسليم") : "تسليم"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={target !== null}
        title={`تسليم — ${target?.title ?? ""}`}
        onClose={() => setTarget(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setTarget(null)}>إلغاء</button>
            <button className="btn btn-primary" onClick={submit} disabled={saving || (!content && !file)}>
              {saving ? "جاري التسليم..." : "تسليم الواجب"}
            </button>
          </>
        }
      >
        <Field label="إجابتك">
          <textarea className="textarea" style={{ minHeight: 140 }} value={content} onChange={(e) => setContent(e.target.value)} />
        </Field>
        <Field label="أو ارفع ملف (اختياري)" hint="صورة أو PDF، أقصى حجم 10 ميجا">
          <input className="input" type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </Field>
      </Modal>
    </>
  );
}
