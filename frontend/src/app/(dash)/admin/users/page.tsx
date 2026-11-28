"use client";

import { useCallback, useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { Role, User } from "@/lib/types";
import { ParentLinkModal } from "@/components/ParentLinkModal";
import { Alert, Badge, Card, Empty, Field, Loader, Modal } from "@/components/ui";

type ListPayload = {
  items: User[];
  meta: { current_page: number; last_page: number; total: number; per_page: number };
};

const ROLE_LABEL: Record<string, string> = {
  system: "مدير النظام",
  admin: "أدمن",
  teacher: "معلم",
  student: "طالب",
  parent: "ولي أمر",
};

export default function UsersPage() {
  const [data, setData] = useState<ListPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [role, setRole] = useState("");
  const [linkParent, setLinkParent] = useState<User | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [pwTarget, setPwTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "student" as Role, phone: "", is_active: true });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ page: String(page), per_page: "12" });
      if (role) qs.set("role", role);
      if (search.trim()) qs.set("search", search.trim());
      const res = await api<ListPayload>(`/admin/users?${qs.toString()}`);
      setData(res);
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setLoading(false);
    }
  }, [page, role, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", email: "", password: "", role: "student", phone: "", is_active: true });
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditing(u);
    setForm({ name: u.name, email: u.email, password: "", role: u.role, phone: u.phone ?? "", is_active: u.is_active });
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      if (editing) {
        await api(`/admin/users/${editing.id}`, {
          method: "PUT",
          body: { name: form.name, email: form.email, role: form.role, phone: form.phone, is_active: form.is_active },
        });
        setNotice("تم تحديث بيانات الحساب");
      } else {
        await api("/admin/users", {
          method: "POST",
          body: {
            name: form.name,
            email: form.email,
            password: form.password,
            role: form.role,
            phone: form.phone,
            is_active: form.is_active,
          },
        });
        setNotice("تم إنشاء الحساب");
      }
      setModalOpen(false);
      await load();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (u: User) => {
    try {
      await api(`/admin/users/${u.id}/toggle-active`, { method: "POST" });
      setNotice(u.is_active ? "تم إيقاف الحساب" : "تم تفعيل الحساب");
      await load();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  const remove = async (u: User) => {
    if (!window.confirm(`حذف الحساب "${u.name}"؟ لا يمكن التراجع.`)) return;
    try {
      await api(`/admin/users/${u.id}`, { method: "DELETE" });
      setNotice("تم حذف الحساب");
      await load();
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  const resetPassword = async () => {
    if (!pwTarget) return;
    try {
      await api(`/admin/users/${pwTarget.id}/reset-password`, { method: "POST", body: { password: newPassword } });
      setNotice("تم تعيين كلمة مرور جديدة");
      setPwTarget(null);
      setNewPassword("");
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}
      {notice ? <Alert type="success">{notice}</Alert> : null}

      <Card
        title="المستخدمون"
        sub={data ? `إجمالي ${data.meta.total} حساب` : "إدارة حسابات الأدمنز والمعلمين والطلاب"}
        action={<button className="btn btn-primary btn-sm" onClick={openCreate}>+ إضافة مستخدم</button>}
      >
        <div className="row" style={{ marginBottom: 14 }}>
          <select className="select" style={{ width: 170 }} value={role} onChange={(e) => { setPage(1); setRole(e.target.value); }}>
            <option value="">كل الأدوار</option>
            <option value="teacher">المعلمون</option>
            <option value="student">الطلاب</option>
            <option value="parent">أولياء الأمور</option>
            <option value="admin">الأدمنز</option>
            <option value="system">مدير النظام</option>
          </select>
          <input
            className="input"
            style={{ maxWidth: 280 }}
            placeholder="ابحث بالاسم أو البريد أو الهاتف"
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
          />
        </div>

        {loading ? (
          <Loader />
        ) : !data || data.items.length === 0 ? (
          <Empty title="لا يوجد مستخدمون" text="جرب تغيير الفلتر أو أضف مستخدم جديد" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>البريد</th>
                  <th>الدور</th>
                  <th>المواد</th>
                  <th>الحالة</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{u.name}</div>
                      {u.phone ? <div className="small muted" dir="ltr" style={{ textAlign: "right" }}>{u.phone}</div> : null}
                    </td>
                    <td dir="ltr" style={{ textAlign: "right" }} className="small">{u.email}</td>
                    <td>
                      <Badge tone={u.role === "student" ? "info" : u.role === "teacher" ? "success" : "warn"}>{ROLE_LABEL[u.role]}</Badge>
                    </td>
                    <td className="mono">{u.subjects_count ?? 0}</td>
                    <td>{u.is_active ? <Badge tone="success">نشط</Badge> : <Badge tone="danger">موقوف</Badge>}</td>
                    <td>
                      <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                        {u.role === "parent" ? <button className="btn btn-ghost btn-sm" onClick={() => setLinkParent(u)}>الأبناء</button> : null}
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(u)}>تعديل</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setPwTarget(u)}>كلمة المرور</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => toggle(u)}>{u.is_active ? "إيقاف" : "تفعيل"}</button>
                        <button className="btn btn-danger btn-sm" onClick={() => remove(u)}>حذف</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.meta.last_page > 1 ? (
          <div className="row" style={{ justifyContent: "center", marginTop: 14 }}>
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>السابق</button>
            <span className="small muted">صفحة {data.meta.current_page} من {data.meta.last_page}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= data.meta.last_page} onClick={() => setPage((p) => p + 1)}>التالي</button>
          </div>
        ) : null}
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? "تعديل مستخدم" : "إضافة مستخدم"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>إلغاء</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "جاري الحفظ..." : "حفظ"}</button>
          </>
        }
      >
        <Field label="الاسم">
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="البريد الإلكتروني">
          <input className="input" dir="ltr" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        {!editing ? (
          <Field label="كلمة المرور" hint="8 أحرف على الأقل">
            <input className="input" dir="ltr" type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
        ) : null}
        <Field label="الدور">
          <select className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
            <option value="student">طالب</option>
            <option value="parent">ولي أمر</option>
            <option value="teacher">معلم</option>
            <option value="admin">أدمن</option>
            <option value="system">مدير النظام</option>
          </select>
        </Field>
        <Field label="رقم الهاتف (اختياري)">
          <input className="input" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <label className="row" style={{ gap: 8 }}>
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
          <span>الحساب نشط</span>
        </label>
      </Modal>

      <Modal
        open={pwTarget !== null}
        title={`كلمة مرور جديدة — ${pwTarget?.name ?? ""}`}
        onClose={() => setPwTarget(null)}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setPwTarget(null)}>إلغاء</button>
            <button className="btn btn-primary" onClick={resetPassword}>حفظ</button>
          </>
        }
      >
        <Field label="كلمة المرور الجديدة" hint="سيتم تسجيل خروج المستخدم من كل الأجهزة">
          <input className="input" dir="ltr" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </Field>
      </Modal>
      <ParentLinkModal parent={linkParent} onClose={() => setLinkParent(null)} />
    </>
  );
}
