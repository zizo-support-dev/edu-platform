"use client";

import { useCallback, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { Subject } from "@/lib/types";
import { Alert, Card, Empty, Loader } from "@/components/ui";

type Row = { student_id: number; student: string; status: string | null; note: string | null; percent: number | null };
const STATUS = [["present", "حاضر"], ["absent", "غائب"], ["late", "متأخر"], ["excused", "بعذر"]] as const;

export default function TeacherAttendancePage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => { api<Subject[]>("/subjects").then((s) => { setSubjects(s); if (s[0]) setSubjectId(String(s[0].id)); }).catch((e) => setError(apiMessage(e))); }, []);

  const load = useCallback(async () => {
    if (!subjectId) return;
    setRows(null);
    try {
      const r = await api<{ rows: Row[] }>(`/teacher/attendance?subject_id=${subjectId}&date=${date}`);
      setRows(r.rows.map((x) => ({ ...x, status: x.status ?? "present" })));
    } catch (e) { setError(apiMessage(e)); }
  }, [subjectId, date]);
  useEffect(() => { void load(); }, [load]);

  const setStatus = (id: number, status: string) => setRows((rs) => rs?.map((r) => (r.student_id === id ? { ...r, status } : r)) ?? null);
  const save = async () => {
    setError(""); setNotice("");
    try {
      await api("/teacher/attendance", { method: "POST", body: { subject_id: Number(subjectId), date, records: rows!.map((r) => ({ student_id: r.student_id, status: r.status, note: r.note })) } });
      setNotice("تم حفظ الحضور (أولياء الأمور بيوصلهم إشعار بالغياب)");
      await load();
    } catch (e) { setError(apiMessage(e)); }
  };

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}
      {notice ? <Alert type="success">{notice}</Alert> : null}
      <Card title="تسجيل الحضور" action={<button className="btn btn-primary btn-sm" onClick={save} disabled={!rows}>حفظ</button>}>
        <div className="row" style={{ gap: 8, marginBottom: 12 }}>
          <select className="select" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ maxWidth: 170 }} />
          <button className="btn btn-ghost btn-sm" onClick={() => setRows((rs) => rs?.map((r) => ({ ...r, status: "present" })) ?? null)}>الكل حاضر</button>
        </div>
        {!rows ? <Loader /> : rows.length === 0 ? <Empty title="مفيش طلاب في المادة" /> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>الطالب</th><th>الحالة</th><th>نسبة الحضور</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.student_id}><td>{r.student}</td>
                <td><div className="row" style={{ gap: 4 }}>{STATUS.map(([k, l]) => (
                  <button key={k} type="button" className={"btn btn-sm " + (r.status === k ? (k === "absent" ? "btn-danger" : "btn-primary") : "btn-ghost")} onClick={() => setStatus(r.student_id, k)}>{l}</button>
                ))}</div></td>
                <td className="mono">{r.percent !== null ? `${r.percent}%` : "—"}</td></tr>
            ))}</tbody></table></div>
        )}
      </Card>
    </>
  );
}
