"use client";

import { useCallback, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { LiveSession, Subject } from "@/lib/types";
import { Alert, Badge, Card, Empty, Field, Loader, Modal } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

export default function TeacherLivePage() {
  const [items, setItems] = useState<LiveSession[] | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    subject_id: "",
    title: "",
    description: "",
    starts_at: "",
    duration_minutes: "60",
    platform: "google_meet",
    meeting_url: "",
    recording_url: "",
  });

  const load = useCallback(async () => {
    try {
      const [s, sub] = await Promise.all([api<LiveSession[]>("/teacher/live-sessions"), api<Subject[]>("/subjects")]);
      setItems(s);
      setSubjects(sub);
    } catch (e) {
      setError(apiMessage(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setForm({
      subject_id: subjects[0] ? String(subjects[0].id) : "",
      title: "",
      description: "",
      starts_at: "",
      duration_minutes: "60",
      platform: "google_meet",
      meeting_url: "",
      recording_url: "",
    });
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await api("/teacher/live-sessions", {
        method: "POST",
        body: {
          subject_id: Number(form.subject_id),
          title: form.title,
          description: form.description,
          starts_at: form.starts_at.replace("T", " "),
          duration_minutes: Number(form.duration_minutes),
          platform: form.platform,
          meeting_url: form.meeting_url,
          recording_url: form.recording_url || null,
        },
      });
      setNotice("تم جدولة الحصة");
      setOpen(false);
      await load();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (session: LiveSession, status: string) => {
    try {
      await api(`/teacher/live-sessions/${session.id}`, { method: "PUT", body: { status } });
      await load();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  const remove = async (session: LiveSession) => {
    if (!window.confirm("حذف الحصة؟")) return;
    try {
      await api(`/teacher/live-sessions/${session.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}
      {notice ? <Alert type="success">{notice}</Alert> : null}

      <Card
        title="الحصص المباشرة"
        sub="جدول حصة وأرسل اللينك للطلاب"
        action={<button className="btn btn-primary btn-sm" onClick={openCreate} disabled={subjects.length === 0}>+ حصة جديدة</button>}
      >
        {!items ? (
          <Loader />
        ) : items.length === 0 ? (
          <Empty icon="🎥" title="مفيش حصص" text="جدول أول حصة مباشرة" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>الحصة</th>
                  <th>المادة</th>
                  <th>الموعد</th>
                  <th>المدة</th>
                  <th>الحالة</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.title}</b></td>
                    <td className="small">{s.icon} {s.subject}</td>
                    <td className="small">{fmtDateTime(s.starts_at)}</td>
                    <td className="mono">{s.duration_minutes}د</td>
                    <td>
                      {s.status === "live" ? <Badge tone="danger">شغالة الآن</Badge> : s.status === "ended" ? <Badge>انتهت</Badge> : s.status === "canceled" ? <Badge tone="warn">ملغية</Badge> : <Badge tone="info">مجدولة</Badge>}
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                        <a className="btn btn-primary btn-sm" href={s.meeting_url} target="_blank" rel="noreferrer">ابدأ</a>
                        <button className="btn btn-ghost btn-sm" onClick={() => setStatus(s, s.status === "live" ? "ended" : "live")}>
                          {s.status === "live" ? "إنهاء" : "بدء"}
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => remove(s)}>حذف</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={open}
        title="حصة مباشرة جديدة"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>إلغاء</button>
            <button className="btn btn-primary" onClick={save} disabled={saving || !form.title || !form.meeting_url || !form.starts_at}>
              {saving ? "جاري الحفظ..." : "جدولة"}
            </button>
          </>
        }
      >
        <Field label="المادة">
          <select className="select" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </Field>
        <Field label="عنوان الحصة">
          <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="لينك الحصة" hint="Google Meet أو Zoom">
          <input className="input" dir="ltr" placeholder="https://meet.google.com/..." value={form.meeting_url} onChange={(e) => setForm({ ...form, meeting_url: e.target.value })} />
          <label className="label" style={{ marginTop: 8 }}>رابط التسجيل (اختياري)</label>
          <input className="input" dir="ltr" placeholder="https://..." value={form.recording_url} onChange={(e) => setForm({ ...form, recording_url: e.target.value })} />
        </Field>
        <div className="grid grid-2">
          <Field label="الموعد">
            <input className="input" type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
          </Field>
          <Field label="المدة (دقيقة)">
            <input className="input" type="number" min={5} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} />
          </Field>
        </div>
        <Field label="المنصة">
          <select className="select" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
            <option value="google_meet">Google Meet</option>
            <option value="zoom">Zoom</option>
            <option value="teams">Microsoft Teams</option>
            <option value="other">أخرى</option>
          </select>
        </Field>
      </Modal>
    </>
  );
}
