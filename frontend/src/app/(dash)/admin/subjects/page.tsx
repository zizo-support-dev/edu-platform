"use client";

import { useCallback, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { Subject, SubjectDetail, User } from "@/lib/types";
import { Alert, Badge, Card, Empty, Field, Loader, Modal } from "@/components/ui";

type UsersPayload = { items: User[]; meta: { total: number } };

const EMPTY_FORM = { name: "", code: "", description: "", icon: "📚", color: "#4f46e5", is_active: true };

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [peopleOpen, setPeopleOpen] = useState<SubjectDetail | null>(null);
  const [allTeachers, setAllTeachers] = useState<User[]>([]);
  const [allStudents, setAllStudents] = useState<User[]>([]);
  const [selectedTeachers, setSelectedTeachers] = useState<number[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<number[]>([]);
  const [studentSearch, setStudentSearch] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await api<Subject[]>("/admin/subjects");
      setSubjects(res);
    } catch (e) {
      setError(apiMessage(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const loadPeople = useCallback(async () => {
    try {
      const [t, s] = await Promise.all([
        api<UsersPayload>("/admin/users?role=teacher&per_page=100"),
        api<UsersPayload>("/admin/users?role=student&per_page=100"),
      ]);
      setAllTeachers(t.items);
      setAllStudents(s.items);
    } catch (e) {
      setError(apiMessage(e));
    }
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (s: Subject) => {
    setEditing(s);
    setForm({
      name: s.name,
      code: s.code,
      description: s.description ?? "",
      icon: s.icon,
      color: s.color,
      is_active: s.is_active,
    });
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      if (editing) {
        await api(`/admin/subjects/${editing.id}`, { method: "PUT", body: form });
        setNotice("تم تحديث المادة");
      } else {
        await api("/admin/subjects", { method: "POST", body: form });
        setNotice("تمت إضافة المادة");
      }
      setModalOpen(false);
      await load();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s: Subject) => {
    if (!window.confirm(`حذف مادة "${s.name}"؟ سيتم حذف واجباتها وامتحاناتها.`)) return;
    try {
      await api(`/admin/subjects/${s.id}`, { method: "DELETE" });
      setNotice("تم حذف المادة");
      await load();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  const openPeople = async (s: Subject) => {
    setError("");
    try {
      const detail = await api<SubjectDetail>(`/admin/subjects/${s.id}`);
      setPeopleOpen(detail);
      setSelectedTeachers(detail.teachers.map((t) => t.id));
      setSelectedStudents(detail.students.map((x) => x.id));
      setStudentSearch("");
      await loadPeople();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  const savePeople = async () => {
    if (!peopleOpen) return;
    setSaving(true);
    try {
      await api(`/admin/subjects/${peopleOpen.id}/teachers`, { method: "POST", body: { teacher_ids: selectedTeachers } });
      await api(`/admin/subjects/${peopleOpen.id}/students`, { method: "POST", body: { student_ids: selectedStudents } });
      setNotice("تم تحديث المعلمين والطلاب");
      setPeopleOpen(null);
      await load();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const toggleId = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const filteredStudents = allStudents.filter(
    (s) => !studentSearch.trim() || s.name.includes(studentSearch.trim()) || s.email.includes(studentSearch.trim()),
  );

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}
      {notice ? <Alert type="success">{notice}</Alert> : null}

      <Card
        title="المواد الدراسية"
        sub="٦ مواد أساسية، وتقدر تضيف مواد جديدة في أي وقت"
        action={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ إضافة مادة</button>}
      >
        {!subjects ? (
          <Loader />
        ) : subjects.length === 0 ? (
          <Empty title="لا توجد مواد" text="أضف أول مادة من الزرار فوق" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>المادة</th>
                  <th>الكود</th>
                  <th>المعلمون</th>
                  <th>الطلاب</th>
                  <th>واجبات</th>
                  <th>امتحانات</th>
                  <th>الحالة</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <span style={{ marginInlineEnd: 6 }}>{s.icon}</span>
                      <b>{s.name}</b>
                      {s.description ? <div className="small muted">{s.description}</div> : null}
                    </td>
                    <td dir="ltr" style={{ textAlign: "right" }} className="small mono">{s.code}</td>
                    <td className="mono">{s.teachers_count ?? 0}</td>
                    <td className="mono">{s.students_count ?? 0}</td>
                    <td className="mono">{s.assignments_count ?? 0}</td>
                    <td className="mono">{s.exams_count ?? 0}</td>
                    <td>{s.is_active ? <Badge tone="success">مفتوحة</Badge> : <Badge tone="danger">مغلقة</Badge>}</td>
                    <td>
                      <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openPeople(s)}>المعلمون والطلاب</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(s)}>تعديل</button>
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
        open={modalOpen}
        title={editing ? "تعديل مادة" : "إضافة مادة"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>إلغاء</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "جاري الحفظ..." : "حفظ"}</button>
          </>
        }
      >
        <div className="grid grid-2">
          <Field label="اسم المادة">
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="الكود" hint="مثال: MATH">
            <input className="input" dir="ltr" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </Field>
        </div>
        <Field label="وصف مختصر (اختياري)">
          <textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <div className="grid grid-2">
          <Field label="الأيقونة">
            <input className="input" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} />
          </Field>
          <Field label="اللون">
            <input className="input" type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
          </Field>
        </div>
        <label className="row" style={{ gap: 8 }}>
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
          <span>المادة مفتوحة</span>
        </label>
      </Modal>

      <Modal
        open={peopleOpen !== null}
        wide
        title={`المعلمون والطلاب — ${peopleOpen?.name ?? ""}`}
        onClose={() => setPeopleOpen(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setPeopleOpen(null)}>إلغاء</button>
            <button className="btn btn-primary" onClick={savePeople} disabled={saving}>{saving ? "جاري الحفظ..." : "حفظ"}</button>
          </>
        }
      >
        <div className="grid grid-2">
          <div>
            <div className="card-title" style={{ marginBottom: 8 }}>المعلمون ({selectedTeachers.length})</div>
            <div style={{ maxHeight: 260, overflowY: "auto", border: "1px solid var(--border)", borderRadius: 10, padding: 8 }}>
              {allTeachers.length === 0 ? <div className="small muted">لا يوجد معلمون</div> : null}
              {allTeachers.map((t) => (
                <label key={t.id} className="row" style={{ gap: 8, padding: "6px 4px" }}>
                  <input
                    type="checkbox"
                    checked={selectedTeachers.includes(t.id)}
                    onChange={() => setSelectedTeachers(toggleId(selectedTeachers, t.id))}
                  />
                  <span>{t.name}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <div className="card-title" style={{ marginBottom: 8 }}>الطلاب ({selectedStudents.length})</div>
            <input className="input" placeholder="بحث..." value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} style={{ marginBottom: 8 }} />
            <div style={{ maxHeight: 210, overflowY: "auto", border: "1px solid var(--border)", borderRadius: 10, padding: 8 }}>
              {filteredStudents.map((s) => (
                <label key={s.id} className="row" style={{ gap: 8, padding: "6px 4px" }}>
                  <input
                    type="checkbox"
                    checked={selectedStudents.includes(s.id)}
                    onChange={() => setSelectedStudents(toggleId(selectedStudents, s.id))}
                  />
                  <span>{s.name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
