"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { Exam, ExamResultsPayload, QuestionType } from "@/lib/types";
import { Alert, Badge, Card, Empty, Field, Loader, Stat } from "@/components/ui";
import { fmtDateTime, questionTypeLabel } from "@/lib/format";

export default function ExamDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [exam, setExam] = useState<Exam | null>(null);
  const [results, setResults] = useState<ExamResultsPayload | null>(null);
  const [tab, setTab] = useState<"questions" | "results" | "essays">("questions");
  const [essays, setEssays] = useState<{ id: number; student: string; question: string; answer: string | null; max_marks: number; marks: number | null; feedback: string | null; graded: boolean }[] | null>(null);
  const [gradeInputs, setGradeInputs] = useState<Record<number, { marks: string; feedback: string }>>({});
  const [bankCount, setBankCount] = useState("5");
  const [bankType, setBankType] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const [type, setType] = useState<QuestionType>("mcq");
  const [text, setText] = useState("");
  const [options, setOptions] = useState<string[]>(["", "", "", ""]);
  const [correct, setCorrect] = useState("");
  const [marks, setMarks] = useState("1");

  const loadExam = useCallback(async () => {
    if (!id) return;
    try {
      const res = await api<Exam>(`/teacher/exams/${id}`);
      setExam(res);
    } catch (e) {
      setError(apiMessage(e));
    }
  }, [id]);

  const loadResults = useCallback(async () => {
    if (!id) return;
    try {
      const res = await api<ExamResultsPayload>(`/teacher/exams/${id}/results`);
      setResults(res);
    } catch (e) {
      setError(apiMessage(e));
    }
  }, [id]);

  useEffect(() => {
    void loadExam();
  }, [loadExam]);

  const loadEssays = useCallback(async () => {
    if (!id) return;
    try {
      setEssays(await api(`/teacher/exams/${id}/essays`));
    } catch (e) {
      setError(apiMessage(e));
    }
  }, [id]);

  useEffect(() => {
    if (tab === "results") void loadResults();
    if (tab === "essays") void loadEssays();
  }, [tab, loadResults, loadEssays]);

  const gradeEssay = async (answerId: number) => {
    const g = gradeInputs[answerId];
    if (!g || g.marks === "") return;
    try {
      await api(`/teacher/answers/${answerId}/grade`, { method: "POST", body: { marks: Number(g.marks), feedback: g.feedback || null } });
      setNotice("تم حفظ الدرجة");
      await loadEssays();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  const addFromBank = async () => {
    setError("");
    try {
      const body: Record<string, unknown> = { random_count: Number(bankCount) };
      if (bankType) body.type = bankType;
      const res = await api<{ added: number }>(`/teacher/exams/${id}/from-bank`, { method: "POST", body });
      setNotice(`تمت إضافة ${res.added} سؤال من بنك الأسئلة`);
      await loadExam();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  const addQuestion = async () => {
    setSaving(true);
    setError("");
    try {
      const cleanOptions = type === "mcq" ? options.filter((o) => o.trim() !== "") : [];
      const body: Record<string, unknown> = {
        type,
        question: text,
        correct_answer: type === "essay" ? "" : correct,
        marks: Number(marks),
      };
      if (type === "mcq") body.options = cleanOptions;
      await api(`/teacher/exams/${id}/questions`, { method: "POST", body });
      setNotice("تمت إضافة السؤال");
      setText("");
      setCorrect("");
      setOptions(["", "", "", ""]);
      setMarks("1");
      await loadExam();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const deleteQuestion = async (questionId: number) => {
    if (!window.confirm("حذف السؤال؟")) return;
    try {
      await api(`/teacher/questions/${questionId}`, { method: "DELETE" });
      await loadExam();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  const togglePublish = async () => {
    if (!exam) return;
    try {
      await api(`/teacher/exams/${exam.id}`, { method: "PUT", body: { is_published: !exam.is_published } });
      setNotice(exam.is_published ? "تم إخفاء الامتحان" : "تم نشر الامتحان");
      await loadExam();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  if (error && !exam) return <Alert type="error">{error}</Alert>;
  if (!exam) return <Loader />;

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}
      {notice ? <Alert type="success">{notice}</Alert> : null}

      <Card
        title={exam.title}
        sub={`${exam.subject} • ${exam.duration_minutes} دقيقة • نجاح ${exam.pass_mark}% • ${fmtDateTime(exam.starts_at)} — ${fmtDateTime(exam.ends_at)}`}
        action={
          <div className="row" style={{ gap: 6 }}>
            <Link href="/teacher/exams" className="btn btn-ghost btn-sm">رجوع</Link>
            <button className="btn btn-primary btn-sm" onClick={togglePublish}>
              {exam.is_published ? "إخفاء من الطلاب" : "نشر للطلاب"}
            </button>
          </div>
        }
        className="section"
      >
        <div className="row" style={{ gap: 8 }}>
          {exam.is_published ? <Badge tone="success">منشور</Badge> : <Badge tone="warn">مسودة</Badge>}
          <Badge tone="info">{exam.questions_count} سؤال</Badge>
          <Badge tone="info">الدرجة الكلية {exam.total_marks}</Badge>
          <Badge>{exam.attempts_count} محاولة</Badge>
        </div>
        <div className="row" style={{ gap: 6, marginTop: 14 }}>
          <button className={"btn btn-sm " + (tab === "questions" ? "btn-primary" : "btn-ghost")} onClick={() => setTab("questions")}>الأسئلة</button>
          <button className={"btn btn-sm " + (tab === "results" ? "btn-primary" : "btn-ghost")} onClick={() => setTab("results")}>النتائج</button>
          <button className={"btn btn-sm " + (tab === "essays" ? "btn-primary" : "btn-ghost")} onClick={() => setTab("essays")}>تصحيح المقالي</button>
        </div>
      </Card>

      {tab === "questions" ? (
        <div className="grid grid-2">
          <Card title="الأسئلة" sub={`${exam.questions?.length ?? 0} سؤال`}>
            {!exam.questions || exam.questions.length === 0 ? (
              <Empty icon="❓" title="مفيش أسئلة" text="ضيف أول سؤال من الفورم" />
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {exam.questions.map((q, index) => (
                  <div key={q.id} className="question">
                    <div className="question-head">
                      <div className="q-index">{index + 1}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600 }}>{q.question}</div>
                        <div className="small muted" style={{ marginTop: 4 }}>
                          {questionTypeLabel(q.type)} • {q.marks} درجة
                        </div>
                        {q.type === "mcq" ? (
                          <div className="small" style={{ marginTop: 6 }}>
                            {q.options.map((o, i) => (
                              <div key={i} style={{ color: o === q.correct_answer ? "var(--success)" : undefined }}>
                                {o === q.correct_answer ? "✓ " : "• "}{o}
                              </div>
                            ))}
                          </div>
                        ) : q.type === "essay" ? (
                          <div className="small muted" style={{ marginTop: 6 }}>سؤال مقالي: بتصححه يدوياً</div>
                        ) : (
                          <div className="small" style={{ marginTop: 6, color: "var(--success)" }}>✓ {q.correct_answer}</div>
                        )}
                      </div>
                      <button className="btn btn-danger btn-sm" onClick={() => deleteQuestion(q.id)}>حذف</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="إضافة سؤال" sub="التصحيح تلقائي حسب الإجابة الصحيحة">
            <Field label="نوع السؤال">
              <select
                className="select"
                value={type}
                onChange={(e) => {
                  const next = e.target.value as QuestionType;
                  setType(next);
                  setCorrect("");
                }}
              >
                <option value="mcq">اختيار من متعدد</option>
                <option value="true_false">صح / خطأ</option>
                <option value="short">إجابة قصيرة</option>
                <option value="essay">مقالي (تصحيح يدوي)</option>
              </select>
            </Field>
            <Field label="نص السؤال">
              <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} />
            </Field>

            {type === "mcq" ? (
              <>
                <Field label="الخيارات" hint="اكتب خيارين على الأقل، وحدد الإجابة الصحيحة">
                  <div style={{ display: "grid", gap: 8 }}>
                    {options.map((o, i) => (
                      <div key={i} className="row" style={{ gap: 8 }}>
                        <input
                          type="radio"
                          name="correct"
                          checked={correct !== "" && correct === o && o.trim() !== ""}
                          onChange={() => setCorrect(o)}
                        />
                        <input
                          className="input"
                          placeholder={`الخيار ${i + 1}`}
                          value={o}
                          onChange={(e) => {
                            const next = [...options];
                            next[i] = e.target.value;
                            setOptions(next);
                          }}
                        />
                      </div>
                    ))}
                    <button className="btn btn-ghost btn-sm" type="button" onClick={() => setOptions([...options, ""])}>+ خيار إضافي</button>
                  </div>
                </Field>
              </>
            ) : null}

            {type === "true_false" ? (
              <Field label="الإجابة الصحيحة">
                <select className="select" value={correct} onChange={(e) => setCorrect(e.target.value)}>
                  <option value="">اختر</option>
                  <option value="صح">صح</option>
                  <option value="خطأ">خطأ</option>
                </select>
              </Field>
            ) : null}

            {type === "short" ? (
              <Field label="الإجابة الصحيحة" hint="لو فيه أكتر من صيغة صحيحة افصل بينهم بـ |">
                <input className="input" value={correct} onChange={(e) => setCorrect(e.target.value)} />
              </Field>
            ) : null}

            <Field label="درجة السؤال">
              <input className="input" type="number" min={0.5} step="0.5" value={marks} onChange={(e) => setMarks(e.target.value)} />
            </Field>
            <button className="btn btn-primary btn-block" onClick={addQuestion} disabled={saving || !text || (type !== "essay" && !correct)}>
              {saving ? "جاري الإضافة..." : "إضافة السؤال"}
            </button>
          </Card>

          <Card title="من بنك الأسئلة" sub="أضف أسئلة عشوائية من بنك أسئلة المادة">
            <Field label="عدد الأسئلة">
              <input className="input" type="number" min={1} value={bankCount} onChange={(e) => setBankCount(e.target.value)} />
            </Field>
            <Field label="النوع (اختياري)">
              <select className="select" value={bankType} onChange={(e) => setBankType(e.target.value)}>
                <option value="">الكل</option>
                <option value="mcq">اختيار من متعدد</option>
                <option value="true_false">صح / خطأ</option>
                <option value="short">إجابة قصيرة</option>
                <option value="essay">مقالي</option>
              </select>
            </Field>
            <button className="btn btn-ghost btn-block" onClick={addFromBank}>إضافة من البنك</button>
            <div className="small muted" style={{ marginTop: 8 }}>
              لإدارة البنك افتح <Link href="/teacher/question-bank">بنك الأسئلة</Link>
            </div>
          </Card>
        </div>
      ) : tab === "essays" ? (
        <Card title="تصحيح الأسئلة المقالية" sub="الدرجة النهائية للطالب بتظهر بعد تصحيح كل المقالي">
          {!essays ? (
            <Loader />
          ) : essays.length === 0 ? (
            <Empty icon="✍️" title="مفيش إجابات مقالية متسلّمة" />
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {essays.map((a) => (
                <div key={a.id} className="question">
                  <div style={{ fontWeight: 700 }}>{a.student} {a.graded ? <Badge tone="success">مصحح</Badge> : <Badge tone="warn">محتاج تصحيح</Badge>}</div>
                  <div className="small muted" style={{ margin: "4px 0" }}>{a.question}</div>
                  <div style={{ whiteSpace: "pre-wrap", background: "var(--bg, #f8fafc)", padding: 10, borderRadius: 8 }}>{a.answer || "—"}</div>
                  <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                    <input className="input" style={{ width: 110 }} type="number" min={0} max={a.max_marks} step="0.5" placeholder={`من ${a.max_marks}`}
                      value={gradeInputs[a.id]?.marks ?? (a.marks ?? "")}
                      onChange={(e) => setGradeInputs({ ...gradeInputs, [a.id]: { marks: e.target.value, feedback: gradeInputs[a.id]?.feedback ?? a.feedback ?? "" } })} />
                    <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="ملاحظة للطالب"
                      value={gradeInputs[a.id]?.feedback ?? a.feedback ?? ""}
                      onChange={(e) => setGradeInputs({ ...gradeInputs, [a.id]: { marks: gradeInputs[a.id]?.marks ?? String(a.marks ?? ""), feedback: e.target.value } })} />
                    <button className="btn btn-primary btn-sm" onClick={() => gradeEssay(a.id)}>حفظ</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <>
          {!results ? (
            <Loader />
          ) : (
            <>
              <div className="grid grid-4 section">
                <Stat label="سلّموا" value={results.summary.submitted} icon="✅" tone="green" />
                <Stat label="المتوسط" value={results.summary.average ?? "—"} icon="📈" />
                <Stat label="أعلى درجة" value={results.summary.highest ?? "—"} icon="🏆" tone="amber" />
                <Stat label="نسبة النجاح" value={results.summary.pass_rate !== null ? `${results.summary.pass_rate}%` : "—"} icon="🎯" tone="red" />
              </div>
              <Card title="نتائج الطلاب" sub={`الدرجة الكلية ${results.total_marks}`}>
                {results.rows.length === 0 ? (
                  <Empty title="مفيش طلاب" />
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>الطالب</th>
                          <th>الحالة</th>
                          <th>الدرجة</th>
                          <th>النسبة</th>
                          <th>وقت التسليم</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.rows.map((r) => {
                          const pct = r.score !== null && r.total_marks > 0 ? Math.round((r.score / r.total_marks) * 100) : null;
                          return (
                            <tr key={r.student_id}>
                              <td>
                                <b>{r.student}</b>
                                <div className="small muted" dir="ltr" style={{ textAlign: "right" }}>{r.email}</div>
                              </td>
                              <td>
                                {r.status === "pending_grading" ? <Badge tone="warn">بانتظار تصحيح المقالي</Badge> : r.status === "submitted" ? <Badge tone="success">سلّم</Badge> : r.status === "in_progress" ? <Badge tone="warn">جاري</Badge> : <Badge>لم يبدأ</Badge>}
                              </td>
                              <td className="mono">{r.score !== null ? `${r.score} من ${r.total_marks}` : "—"}</td>
                              <td className="mono">{pct !== null ? `${pct}%` : "—"}</td>
                              <td className="small">{fmtDateTime(r.submitted_at)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </>
      )}
    </>
  );
}
