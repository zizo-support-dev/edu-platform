"use client";

import { useCallback, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Announcement, Subject } from "@/lib/types";
import { Alert, Badge, Card, Empty, Field, Loader } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [busy, setBusy] = useState(false);

  const canPost = user?.role !== "student";

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([api<Announcement[]>("/announcements"), api<Subject[]>("/subjects")]);
      setItems(a);
      setSubjects(s);
    } catch (e) {
      setError(apiMessage(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const post = async () => {
    setBusy(true);
    setError("");
    try {
      await api("/announcements", {
        method: "POST",
        body: { title, body, subject_id: subjectId ? Number(subjectId) : null },
      });
      setTitle("");
      setBody("");
      setSubjectId("");
      setNotice("تم نشر الإعلان");
      await load();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm("حذف الإعلان؟")) return;
    try {
      await api(`/announcements/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}
      {notice ? <Alert type="success">{notice}</Alert> : null}

      {canPost ? (
        <Card title="إعلان جديد" sub="هيوصل لكل الطلاب المسجلين" className="section">
          <div className="grid grid-2">
            <Field label="العنوان">
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label="المادة (اختياري)" hint="سيبها فاضية لو الإعلان لكل المنصة">
              <select className="select" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                <option value="">كل المنصة</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="النص">
            <textarea className="textarea" value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <button className="btn btn-primary" onClick={post} disabled={busy || !title || !body}>
            {busy ? "جاري النشر..." : "نشر الإعلان"}
          </button>
        </Card>
      ) : null}

      <Card title="الإعلانات" sub={items ? `${items.length} إعلان` : ""}>
        {!items ? (
          <Loader />
        ) : items.length === 0 ? (
          <Empty icon="📢" title="لا توجد إعلانات" />
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {items.map((a) => (
              <div key={a.id} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 14 }}>
                <div className="between">
                  <div className="row" style={{ gap: 8 }}>
                    <b>{a.title}</b>
                    {a.subject ? <Badge tone="info">{a.subject}</Badge> : <Badge>لكل المنصة</Badge>}
                  </div>
                  <div className="row" style={{ gap: 10 }}>
                    <span className="small muted">{fmtDateTime(a.created_at)}</span>
                    {canPost ? <button className="btn btn-danger btn-sm" onClick={() => remove(a.id)}>حذف</button> : null}
                  </div>
                </div>
                <p style={{ margin: "8px 0 0", whiteSpace: "pre-wrap" }}>{a.body}</p>
                {a.author ? <div className="small muted" style={{ marginTop: 8 }}>— {a.author}</div> : null}
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
