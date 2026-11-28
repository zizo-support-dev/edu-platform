"use client";

import { useState } from "react";
import { api, apiMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Alert, Badge, Card, Field } from "@/components/ui";
import { fmtDate } from "@/lib/format";

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const sendVerify = async () => {
    try {
      const r = await api<null>("/auth/send-verification", { method: "POST" });
      setNotice("تم الطلب، لو خدمة البريد شغالة هيوصلك رابط التأكيد");
      void r;
    } catch (e) {
      setError(apiMessage(e));
    }
  };

  const saveProfile = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await api<typeof user>("/auth/profile", { method: "PUT", body: { name, phone, bio } });
      setUser(updated);
      setNotice("تم تحديث بياناتك");
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api("/auth/password", {
        method: "POST",
        body: { current_password: current, password: next, password_confirmation: confirm },
      });
      await logout();
      window.location.href = "/login";
    } catch (e) {
      setError(apiMessage(e));
      setBusy(false);
    }
  };

  return (
    <>
      {error ? <Alert type="error">{error}</Alert> : null}
      {user.email_verified === false ? (
        <Alert type="info">
          بريدك الإلكتروني لسه مش مؤكد. <button className="btn btn-ghost btn-sm" onClick={sendVerify} type="button">إرسال رابط التأكيد</button>
        </Alert>
      ) : null}
      {notice ? <Alert type="success">{notice}</Alert> : null}

      <div className="grid grid-2">
        <Card title="بياناتي" sub="تعديل الاسم ورقم الهاتف">
          <Field label="الاسم">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="رقم الهاتف">
            <input className="input" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label="نبذة (اختياري)">
            <textarea className="textarea" value={bio} onChange={(e) => setBio(e.target.value)} />
          </Field>
          <button className="btn btn-primary" onClick={saveProfile} disabled={busy}>حفظ التعديلات</button>
        </Card>

        <div>
          <Card title="الحساب" className="section">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span className="muted small">البريد</span>
              <span dir="ltr">{user.email}</span>
            </div>
            <div className="row" style={{ justifyContent: "space-between", marginTop: 8 }}>
              <span className="muted small">الدور</span>
              <Badge tone="info">{user.role_label}</Badge>
            </div>
            <div className="row" style={{ justifyContent: "space-between", marginTop: 8 }}>
              <span className="muted small">الحالة</span>
              {user.is_active ? <Badge tone="success">نشط</Badge> : <Badge tone="danger">موقوف</Badge>}
            </div>
            <div className="row" style={{ justifyContent: "space-between", marginTop: 8 }}>
              <span className="muted small">تاريخ الانضمام</span>
              <span>{fmtDate(user.created_at)}</span>
            </div>
          </Card>

          <Card title="تغيير كلمة المرور" sub="هيتم تسجيل خروجك بعد التغيير">
            <Field label="كلمة المرور الحالية">
              <input className="input" dir="ltr" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            </Field>
            <div className="grid grid-2">
              <Field label="كلمة المرور الجديدة">
                <input className="input" dir="ltr" type="password" value={next} onChange={(e) => setNext(e.target.value)} />
              </Field>
              <Field label="تأكيد كلمة المرور">
                <input className="input" dir="ltr" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </Field>
            </div>
            <button className="btn btn-primary" onClick={changePassword} disabled={busy || !current || !next}>
              تغيير كلمة المرور
            </button>
          </Card>
        </div>
      </div>
    </>
  );
}
