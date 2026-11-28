"use client";

import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Subject } from "@/lib/types";
import { Alert, Card, Empty, Field, Loader } from "@/components/ui";

type Slot = { id: number; subject_id: number; subject: string | null; icon: string | null; color: string | null; teacher: string | null; day_of_week: number; starts_at: string; ends_at: string; room: string | null };
const DAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];

export default function TimetablePage() {
  const { user } = useAuth();
  const canEdit = user && ["system", "admin", "teacher"].includes(user.role);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ subject_id: "", day_of_week: "0", starts_at: "08:00", ends_at: "08:45", room: "" });

  const load = () => api<Slot[]>("/timetable").then(setSlots).catch((e) => setError(apiMessage(e)));
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (!canEdit) return;
    api<Subject[]>(user!.role === "teacher" ? "/subjects" : "/admin/subjects").then((s) => { setSubjects(s); if (s[0]) setForm((f) => ({ ...f, subject_id: String(s[0].id) })); }).catch(() => {});
  }, [canEdit, user]);

  const add = async () => {
    setError("");
    try {
      await api("/timetable", { method: "POST", body: { ...form, subject_id: Number(form.subject_id), day_of_week: Number(form.day_of_week), room: form.room || null } });
      await load();
    } catch (e) { setError(apiMessage(e)); }
  };
  const del = async (id: number) => { await api(`/timetable/${id}`, { method: "DELETE" }); await load(); };

  if (!slots) return error ? <Alert type="error">{error}</Alert> : <Loader />;

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}
      <Card title="الجدول الأسبوعي">
        {slots.length === 0 ? <Empty icon="🗓️" title="الجدول فاضي" /> : (
          <div className="grid grid-3">
            {DAYS.map((d, i) => {
              const day = slots.filter((s) => s.day_of_week === i);
              if (!day.length) return null;
              return (
                <div key={d}>
                  <div style={{ fontWeight: 800, marginBottom: 6 }}>{d}</div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {day.map((s) => (
                      <div key={s.id} className="question" style={{ borderInlineStart: `4px solid ${s.color ?? "#4f46e5"}` }}>
                        <div style={{ fontWeight: 700 }}>{s.icon} {s.subject}</div>
                        <div className="small muted mono">{s.starts_at} - {s.ends_at}{s.room ? ` • قاعة ${s.room}` : ""}</div>
                        {s.teacher ? <div className="small muted">{s.teacher}</div> : null}
                        {canEdit ? <button className="btn btn-ghost btn-sm" onClick={() => del(s.id)}>حذف</button> : null}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      {canEdit ? (
        <Card title="إضافة حصة">
          <div className="grid grid-3">
            <Field label="المادة"><select className="select" value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="اليوم"><select className="select" value={form.day_of_week} onChange={(e) => setForm({ ...form, day_of_week: e.target.value })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Field>
            <Field label="القاعة"><input className="input" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} /></Field>
            <Field label="من"><input className="input" type="time" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} /></Field>
            <Field label="إلى"><input className="input" type="time" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} /></Field>
          </div>
          <button className="btn btn-primary" onClick={add}>إضافة</button>
        </Card>
      ) : null}
    </>
  );
}
