"use client";

import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { Subject } from "@/lib/types";
import { Alert, Badge, Card, Empty, Field, Loader } from "@/components/ui";
import { questionTypeLabel } from "@/lib/format";

type Q = { id: number; subject_id: number; subject: string | null; type: string; question: string; options: string[]; correct_answer: string | null; marks: number; difficulty: string; tag: string | null };
const DIFF: Record<string, string> = { easy: "سهل", medium: "متوسط", hard: "صعب" };

export default function QuestionBankPage() {
  const [items, setItems] = useState<Q[] | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState({ subject_id: "", type: "" });
  const [form, setForm] = useState({ subject_id: "", type: "mcq", question: "", options: ["", "", "", ""], correct: "", marks: "1", difficulty: "medium", tag: "" });

  const load = () => {
    const qs = new URLSearchParams();
    if (filter.subject_id) qs.set("subject_id", filter.subject_id);
    if (filter.type) qs.set("type", filter.type);
    return api<Q[]>(`/teacher/question-bank?${qs}`).then(setItems).catch((e) => setError(apiMessage(e)));
  };
  useEffect(() => { void load(); }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api<Subject[]>("/subjects").then((s) => { setSubjects(s); if (s[0]) setForm((f) => ({ ...f, subject_id: String(s[0].id) })); }).catch(() => {}); }, []);

  const add = async () => {
    setError(""); setNotice("");
    try {
      const body: Record<string, unknown> = { subject_id: Number(form.subject_id), type: form.type, question: form.question, marks: Number(form.marks), difficulty: form.difficulty, tag: form.tag || null };
      if (form.type === "mcq") body.options = form.options.filter((o) => o.trim());
      if (form.type !== "essay") body.correct_answer = form.correct;
      await api("/teacher/question-bank", { method: "POST", body });
      setNotice("تمت الإضافة");
      setForm({ ...form, question: "", correct: "", options: ["", "", "", ""], tag: "" });
      await load();
    } catch (e) { setError(apiMessage(e)); }
  };
  const del = async (id: number) => { if (window.confirm("حذف السؤال؟")) { await api(`/teacher/question-bank/${id}`, { method: "DELETE" }); await load(); } };

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}
      {notice ? <Alert type="success">{notice}</Alert> : null}
      <div className="grid grid-2">
        <Card title="بنك الأسئلة" sub="أسئلتك المحفوظة لإعادة الاستخدام في الامتحانات">
          <div className="row" style={{ gap: 8, marginBottom: 12 }}>
            <select className="select" value={filter.subject_id} onChange={(e) => setFilter({ ...filter, subject_id: e.target.value })}>
              <option value="">كل المواد</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select className="select" value={filter.type} onChange={(e) => setFilter({ ...filter, type: e.target.value })}>
              <option value="">كل الأنواع</option>
              <option value="mcq">اختيار من متعدد</option><option value="true_false">صح / خطأ</option><option value="short">إجابة قصيرة</option><option value="essay">مقالي</option>
            </select>
          </div>
          {!items ? <Loader /> : items.length === 0 ? <Empty icon="🗂️" title="البنك فاضي" /> : (
            <div style={{ display: "grid", gap: 8 }}>
              {items.map((q) => (
                <div key={q.id} className="question">
                  <div className="row" style={{ gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{q.question}</div>
                      <div className="small muted">{q.subject} • {questionTypeLabel(q.type)} • {q.marks} درجة • <Badge>{DIFF[q.difficulty]}</Badge>{q.tag ? ` • ${q.tag}` : ""}</div>
                    </div>
                    <button className="btn btn-danger btn-sm" onClick={() => del(q.id)}>حذف</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card title="سؤال جديد">
          <Field label="المادة"><select className="select" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="النوع"><select className="select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, correct: "" })}>
            <option value="mcq">اختيار من متعدد</option><option value="true_false">صح / خطأ</option><option value="short">إجابة قصيرة</option><option value="essay">مقالي</option></select></Field>
          <Field label="نص السؤال"><textarea className="textarea" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} /></Field>
          {form.type === "mcq" ? (
            <Field label="الخيارات (حدد الصحيح)">
              {form.options.map((o, i) => (
                <div key={i} className="row" style={{ gap: 8, marginBottom: 6 }}>
                  <input type="radio" name="bc" checked={!!o && form.correct === o} onChange={() => setForm({ ...form, correct: o })} />
                  <input className="input" value={o} placeholder={`الخيار ${i + 1}`} onChange={(e) => { const next = [...form.options]; next[i] = e.target.value; setForm({ ...form, options: next }); }} />
                </div>
              ))}
            </Field>
          ) : null}
          {form.type === "true_false" ? <Field label="الإجابة"><select className="select" value={form.correct} onChange={(e) => setForm({ ...form, correct: e.target.value })}><option value="">اختر</option><option value="صح">صح</option><option value="خطأ">خطأ</option></select></Field> : null}
          {form.type === "short" ? <Field label="الإجابة الصحيحة" hint="افصل الصيغ بـ |"><input className="input" value={form.correct} onChange={(e) => setForm({ ...form, correct: e.target.value })} /></Field> : null}
          <div className="grid grid-3">
            <Field label="الدرجة"><input className="input" type="number" min={0.5} step="0.5" value={form.marks} onChange={(e) => setForm({ ...form, marks: e.target.value })} /></Field>
            <Field label="الصعوبة"><select className="select" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}><option value="easy">سهل</option><option value="medium">متوسط</option><option value="hard">صعب</option></select></Field>
            <Field label="وسم"><input className="input" value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} /></Field>
          </div>
          <button className="btn btn-primary btn-block" onClick={add} disabled={!form.question || (form.type !== "essay" && !form.correct)}>إضافة للبنك</button>
        </Card>
      </div>
    </>
  );
}
