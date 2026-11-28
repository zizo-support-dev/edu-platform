"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { AttemptPayload, Exam, ExamResult } from "@/lib/types";
import { Alert, Badge, Card, Loader } from "@/components/ui";
import { clock, questionTypeLabel } from "@/lib/format";

type Phase = "loading" | "taking" | "result" | "closed";

export default function ExamAttemptPage() {
  const params = useParams<{ id: string }>();
  const examId = params?.id;
  const [phase, setPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState<AttemptPayload | null>(null);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const submittingRef = useRef(false);

  const boot = useCallback(async () => {
    if (!examId) return;
    setError("");
    try {
      const list = await api<Exam[]>("/student/exams");
      const exam = list.find((e) => String(e.id) === String(examId));
      if (!exam) {
        setError("الامتحان غير موجود أو مش متاح لك");
        setPhase("closed");
        return;
      }
      if (exam.attempt?.status === "submitted") {
        const res = await api<ExamResult>(`/student/attempts/${exam.attempt.id}/result`);
        setResult(res);
        setPhase("result");
        return;
      }
      let payload: AttemptPayload;
      if (exam.attempt?.status === "in_progress") {
        payload = await api<AttemptPayload>(`/student/attempts/${exam.attempt.id}`);
      } else {
        payload = await api<AttemptPayload>(`/student/exams/${exam.id}/start`, { method: "POST" });
      }
      const saved: Record<number, string> = {};
      payload.questions.forEach((q) => {
        if (q.saved_answer) saved[q.id] = q.saved_answer;
      });
      setAnswers(saved);
      setAttempt(payload);
      setRemaining(payload.remaining_seconds ?? 0);
      setPhase("taking");
    } catch (e) {
      setError(apiMessage(e));
      setPhase("closed");
    }
  }, [examId]);

  useEffect(() => {
    void boot();
  }, [boot]);

  const submit = useCallback(
    async (auto = false) => {
      if (!attempt || submittingRef.current) return;
      submittingRef.current = true;
      setBusy(true);
      try {
        const payload = Object.entries(answers).map(([qid, answer]) => ({ question_id: Number(qid), answer }));
        const res = await api<ExamResult>(`/student/attempts/${attempt.attempt_id}/submit`, {
          method: "POST",
          body: { answers: payload },
        });
        setResult(res);
        setPhase("result");
        if (auto) setError("انتهى وقت الامتحان وتم التسليم تلقائياً");
      } catch (e) {
        setError(apiMessage(e));
        submittingRef.current = false;
      } finally {
        setBusy(false);
      }
    },
    [attempt, answers],
  );

  useEffect(() => {
    if (phase !== "taking") return;
    const timer = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void submit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, submit]);

  const choose = async (questionId: number, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    if (!attempt) return;
    try {
      await api(`/student/attempts/${attempt.attempt_id}/answer`, {
        method: "POST",
        body: { question_id: questionId, answer: value },
      });
    } catch {
      // autosave failure is non-fatal; the submit call sends all answers anyway
    }
  };

  if (phase === "loading") return <Loader label="بنجهز الامتحان..." />;

  if (phase === "closed") {
    return (
      <>
        {error ? <Alert type="error">{error}</Alert> : null}
        <Link href="/student/exams" className="btn btn-ghost">رجوع للامتحانات</Link>
      </>
    );
  }

  if (phase === "result" && result) {
    return (
      <>
        {error ? <Alert type="info">{error}</Alert> : null}
        <Card title={`نتيجة: ${result.title}`} sub={result.subject ?? ""} className="section">
          <div className="grid grid-4">
            <div className="stat">
              <span className="stat-label">درجتك</span>
              <span className="stat-value">{result.score} من {result.total_marks}</span>
            </div>
            <div className="stat">
              <span className="stat-label">النسبة</span>
              <span className="stat-value">{result.percent}%</span>
            </div>
            <div className="stat">
              <span className="stat-label">النتيجة</span>
              <span className="stat-value">{result.pending_grading ? "قيد التصحيح ⏳" : result.passed ? "ناجح ✅" : "راسب ❌"}</span>
            </div>
            <div className="stat">
              <span className="stat-label">درجة النجاح</span>
              <span className="stat-value">{result.pass_mark}%</span>
            </div>
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <Link href="/student/exams" className="btn btn-ghost">كل الامتحانات</Link>
            <Link href="/student/grades" className="btn btn-primary">دفتر الدرجات</Link>
          </div>
        </Card>

        {result.show_answers && result.details ? (
          <Card title="مراجعة الإجابات" sub="الإجابة الصحيحة ودرجتك في كل سؤال">
            <div style={{ display: "grid", gap: 10 }}>
              {result.details.map((d, index) => (
                <div key={d.question_id} className="question">
                  <div className="question-head">
                    <div className="q-index">{index + 1}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{d.question}</div>
                      <div className="small muted">{questionTypeLabel(d.type)} • {d.marks_awarded} من {d.marks}</div>
                      <div className="small" style={{ marginTop: 6 }}>
                        إجابتك: <b style={{ color: d.type === "essay" ? undefined : d.is_correct ? "var(--success)" : "var(--danger)" }}>{d.answer ?? "—"}</b>
                      </div>
                      {d.type !== "essay" && !d.is_correct ? <div className="small" style={{ color: "var(--success)" }}>الصحيح: {d.correct_answer}</div> : null}
                      {d.feedback ? <div className="small muted">ملاحظة المعلم: {d.feedback}</div> : null}
                    </div>
                    {d.type === "essay" ? (
                      <Badge tone={d.pending ? "warn" : "info"}>{d.pending ? "قيد التصحيح" : "مصحح"}</Badge>
                    ) : (
                      <Badge tone={d.is_correct ? "success" : "danger"}>{d.is_correct ? "صح" : "غلط"}</Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ) : null}
      </>
    );
  }

  if (!attempt) return <Loader />;

  const answeredCount = Object.keys(answers).filter((k) => (answers[Number(k)] ?? "").trim() !== "").length;

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}

      <Card
        title={attempt.exam.title}
        sub={attempt.exam.description ?? ""}
        action={
          <div className="row" style={{ gap: 12 }}>
            <Badge tone={remaining < 120 ? "danger" : "info"}>
              <span className="exam-timer">⏱ {clock(remaining)}</span>
            </Badge>
            <Badge tone="success">{answeredCount} من {attempt.questions.length}</Badge>
          </div>
        }
        className="section"
      >
        <div className="progress">
          <span style={{ width: `${(answeredCount / Math.max(1, attempt.questions.length)) * 100}%` }} />
        </div>
      </Card>

      {attempt.questions.map((q, index) => (
        <div key={q.id} className="question">
          <div className="question-head">
            <div className="q-index">{index + 1}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{q.question}</div>
              <div className="small muted" style={{ marginBottom: 8 }}>{questionTypeLabel(q.type)} • {q.marks} درجة</div>

              {q.type === "essay" ? (
                <textarea
                  className="textarea"
                  rows={6}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => void choose(q.id, e.target.value)}
                  placeholder="اكتب إجابتك بالتفصيل هنا"
                />
              ) : q.type === "short" ? (
                <input
                  className="input"
                  value={answers[q.id] ?? ""}
                  onChange={(e) => void choose(q.id, e.target.value)}
                  placeholder="اكتب إجابتك هنا"
                />
              ) : (
                q.options.map((option) => (
                  <label key={option} className={"option" + (answers[q.id] === option ? " selected" : "")}>
                    <input
                      type="radio"
                      name={`q-${q.id}`}
                      checked={answers[q.id] === option}
                      onChange={() => void choose(q.id, option)}
                    />
                    <span>{option}</span>
                  </label>
                ))
              )}
            </div>
          </div>
        </div>
      ))}

      <div className="row" style={{ justifyContent: "space-between", marginTop: 8 }}>
        <span className="small muted">الإجابات بتتحفظ تلقائياً</span>
        <button
          className="btn btn-success"
          onClick={() => void submit(false)}
          disabled={busy}
        >
          {busy ? "جاري التسليم..." : "تسليم الامتحان"}
        </button>
      </div>
    </>
  );
}
