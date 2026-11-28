"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { Exam, Subject } from "@/lib/types";
import { Alert, Badge, Card, Empty, Field, Loader, Modal } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

export default function TeacherExamsPage() {
  const [items, setItems] = useState<Exam[] | null>(null);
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
    ends_at: "",
    duration_minutes: "30",
    pass_mark: "50",
    is_published: false,
    shuffle_questions: false,
    shuffle_options: false,
    questions_per_attempt: "",
    show_answers: true,
  });

  const load = useCallback(async () => {
    try {
      const [e, s] = await Promise.all([api<Exam[]>("/teacher/exams"), api<Subject[]>("/subjects")]);
      setItems(e);
      setSubjects(s);
    } catch (err) {
      setError(apiMessage(err));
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
      ends_at: "",
      duration_minutes: "30",
      pass_mark: "50",
      is_published: false,
      shuffle_questions: false,
      shuffle_options: false,
      questions_per_attempt: "",
      show_answers: true,
    });
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await api("/teacher/exams", {
        method: "POST",
        body: {
          subject_id: Number(form.subject_id),
          title: form.title,
          description: form.description,
          starts_at: form.starts_at ? form.starts_at.replace("T", " ") : null,
          ends_at: form.ends_at ? form.ends_at.replace("T", " ") : null,
          duration_minutes: Number(form.duration_minutes),
          pass_mark: Number(form.pass_mark),
          is_published: form.is_published,
          shuffle_questions: form.shuffle_questions,
          shuffle_options: form.shuffle_options,
          questions_per_attempt: form.questions_per_attempt ? Number(form.questions_per_attempt) : null,
          show_answers: form.show_answers,
        },
      });
      setNotice("تم إنشاء الامتحان، ضيف الأسئلة من صفحته");
      setOpen(false);
      await load();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (exam: Exam) => {
    try {
      await api(`/teacher/exams/${exam.id}`, { method: "PUT", body: { is_published: !exam.is_published } });
      setNotice(exam.is_published ? "تم إخفاء الامتحان" : "تم نشر الامتحان للطلاب");
      await load();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  const remove = async (exam: Exam) => {
    if (!window.confirm(`حذف امتحان "${exam.title}"؟`)) return;
    try {
      await api(`/teacher/exams/${exam.id}`, { method: "DELETE" });
      setNotice("تم حذف الامتحان");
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
        title="الامتحانات"
        sub="كل امتحان بيتصحح تلقائياً بعد ما الطالب يسلّم"
        action={<button className="btn btn-primary btn-sm" onClick={openCreate} disabled={subjects.length === 0}>+ امتحان جديد</button>}
      >
        {!items ? (
          <Loader />
        ) : items.length === 0 ? (
          <Empty icon="🧪" title="مفيش امتحانات" text="أنشئ امتحان وضيف أسئلته" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>الامتحان</th>
                  <th>المادة</th>
                  <th>الأسئلة</th>
                  <th>الدرجة الكلية</th>
                  <th>المدة</th>
                  <th>المتاح</th>
                  <th>الحالة</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((e) => (
                  <tr key={e.id}>
                    <td><b>{e.title}</b></td>
                    <td className="small">{e.icon} {e.subject}</td>
                    <td className="mono">{e.questions_count ?? 0}</td>
                    <td className="mono">{e.total_marks ?? 0}</td>
                    <td className="mono">{e.duration_minutes}د</td>
                    <td className="small">{fmtDateTime(e.starts_at)} — {fmtDateTime(e.ends_at)}</td>
                    <td>{e.is_published ? <Badge tone="success">منشور</Badge> : <Badge tone="warn">مسودة</Badge>}</td>
                    <td>
                      <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                        <Link className="btn btn-primary btn-sm" href={`/teacher/exams/${e.id}`}>الأسئلة والنتائج</Link>
                        <button className="btn btn-ghost btn-sm" onClick={() => togglePublish(e)}>{e.is_published ? "إخفاء" : "نشر"}</button>
                        <button className="btn btn-danger btn-sm" onClick={() => remove(e)}>حذف</button>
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
        title="امتحان جديد"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>إلغاء</button>
            <button className="btn btn-primary" onClick={save} disabled={saving || !form.title || !form.subject_id}>
              {saving ? "جاري الحفظ..." : "إنشاء"}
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
        <Field label="عنوان الامتحان">
          <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="تعليمات (اختياري)">
          <textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <div className="grid grid-2">
          <Field label="يبدأ">
            <input className="input" type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
          </Field>
          <Field label="ينتهي">
            <input className="input" type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
          </Field>
        </div>
        <div className="grid grid-2">
          <Field label="المدة (دقيقة)">
            <input className="input" type="number" min={1} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} />
          </Field>
          <Field label="درجة النجاح %">
            <input className="input" type="number" min={0} max={100} value={form.pass_mark} onChange={(e) => setForm({ ...form, pass_mark: e.target.value })} />
          </Field>
        </div>
        <Field label="عدد الأسئلة لكل طالب (اختياري)" hint="لو أقل من عدد أسئلة الامتحان كل طالب بياخد أسئلة عشوائية مختلفة">
          <input className="input" type="number" min={1} value={form.questions_per_attempt} onChange={(e) => setForm({ ...form, questions_per_attempt: e.target.value })} />
        </Field>
        <div className="row" style={{ gap: 16, flexWrap: "wrap" }}>
          <label className="row" style={{ gap: 6 }}>
            <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
            <span>نشر للطلاب</span>
          </label>
          <label className="row" style={{ gap: 6 }}>
            <input type="checkbox" checked={form.shuffle_questions} onChange={(e) => setForm({ ...form, shuffle_questions: e.target.checked })} />
            <span>ترتيب الأسئلة عشوائي</span>
          </label>
          <label className="row" style={{ gap: 6 }}>
            <input type="checkbox" checked={form.shuffle_options} onChange={(e) => setForm({ ...form, shuffle_options: e.target.checked })} />
            <span>ترتيب الاختيارات عشوائي</span>
          </label>
          <label className="row" style={{ gap: 6 }}>
            <input type="checkbox" checked={form.show_answers} onChange={(e) => setForm({ ...form, show_answers: e.target.checked })} />
            <span>إظهار الإجابات الصحيحة</span>
          </label>
        </div>
      </Modal>
    </>
  );
}
