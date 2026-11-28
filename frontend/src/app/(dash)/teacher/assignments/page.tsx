"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { Assignment, Subject } from "@/lib/types";
import { Alert, Badge, Card, Empty, Field, Loader, Modal } from "@/components/ui";
import { fmtDateTime, isOverdue } from "@/lib/format";

export default function TeacherAssignmentsPage() {
  const [items, setItems] = useState<Assignment[] | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ subject_id: "", title: "", description: "", due_at: "", max_score: "10" });

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([api<Assignment[]>("/teacher/assignments"), api<Subject[]>("/subjects")]);
      setItems(a);
      setSubjects(s);
    } catch (e) {
      setError(apiMessage(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ subject_id: subjects[0] ? String(subjects[0].id) : "", title: "", description: "", due_at: "", max_score: "10" });
    setOpen(true);
  };

  const openEdit = (a: Assignment) => {
    setEditing(a);
    setForm({
      subject_id: String(a.subject_id ?? ""),
      title: a.title,
      description: a.description ?? "",
      due_at: a.due_at ? a.due_at.slice(0, 16) : "",
      max_score: String(a.max_score),
    });
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const body = {
        subject_id: Number(form.subject_id),
        title: form.title,
        description: form.description,
        due_at: form.due_at ? form.due_at.replace("T", " ") : null,
        max_score: Number(form.max_score),
      };
      if (editing) {
        await api(`/teacher/assignments/${editing.id}`, { method: "PUT", body });
        setNotice("تم تحديث الواجب");
      } else {
        await api("/teacher/assignments", { method: "POST", body });
        setNotice("تم إضافة الواجب");
      }
      setOpen(false);
      await load();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (a: Assignment) => {
    if (!window.confirm(`حذف واجب "${a.title}"؟`)) return;
    try {
      await api(`/teacher/assignments/${a.id}`, { method: "DELETE" });
      setNotice("تم حذف الواجب");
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
        title="الواجبات"
        sub="الواجبات اللي أنشأتها"
        action={<button className="btn btn-primary btn-sm" onClick={openCreate} disabled={subjects.length === 0}>+ واجب جديد</button>}
      >
        {!items ? (
          <Loader />
        ) : items.length === 0 ? (
          <Empty icon="📝" title="مفيش واجبات لسه" text="ابدأ بإضافة واجب لطلابك" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>الواجب</th>
                  <th>المادة</th>
                  <th>آخر موعد</th>
                  <th>الدرجة</th>
                  <th>التسليمات</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <b>{a.title}</b>
                      {a.description ? <div className="small muted" style={{ maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.description}</div> : null}
                    </td>
                    <td className="small">{a.icon} {a.subject}</td>
                    <td className="small">
                      {fmtDateTime(a.due_at)}
                      {a.due_at && isOverdue(a.due_at) ? <div><Badge tone="danger">انتهى</Badge></div> : null}
                    </td>
                    <td className="mono">{a.max_score}</td>
                    <td className="small">
                      <Badge tone="info">{a.submissions_count ?? 0} تسليم</Badge>{" "}
                      <Badge tone="success">{a.graded_count ?? 0} مصحح</Badge>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                        <Link className="btn btn-primary btn-sm" href={`/teacher/assignments/${a.id}`}>التسليمات</Link>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(a)}>تعديل</button>
                        <button className="btn btn-danger btn-sm" onClick={() => remove(a)}>حذف</button>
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
        title={editing ? "تعديل واجب" : "واجب جديد"}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>إلغاء</button>
            <button className="btn btn-primary" onClick={save} disabled={saving || !form.title || !form.subject_id}>
              {saving ? "جاري الحفظ..." : "حفظ"}
            </button>
          </>
        }
      >
        <Field label="المادة">
          <select className="select" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })} disabled={!!editing}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </Field>
        <Field label="عنوان الواجب">
          <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="التفاصيل">
          <textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <div className="grid grid-2">
          <Field label="آخر موعد للتسليم">
            <input className="input" type="datetime-local" value={form.due_at} onChange={(e) => setForm({ ...form, due_at: e.target.value })} />
          </Field>
          <Field label="الدرجة النهائية">
            <input className="input" type="number" min={1} value={form.max_score} onChange={(e) => setForm({ ...form, max_score: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </>
  );
}
