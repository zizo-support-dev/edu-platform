"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import { Alert, Field } from "@/components/ui";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/auth/reset-password", { method: "POST", body: { token, password, password_confirmation: confirm } });
      setNotice("تم تغيير كلمة المرور. تقدر تسجل دخول دلوقتي.");
    } catch (err) {
      setError(apiMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo">🔐</div>
        <h2 style={{ margin: 0, fontSize: 22 }}>كلمة مرور جديدة</h2>
        <div style={{ height: 16 }} />
        {error ? <Alert type="error">{error}</Alert> : null}
        {notice ? <Alert type="success">{notice}</Alert> : null}
        {!notice ? (
          <form onSubmit={submit}>
            <Field label="كلمة المرور الجديدة" hint="8 حروف على الأقل">
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} dir="ltr" />
            </Field>
            <Field label="تأكيد كلمة المرور">
              <input className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} dir="ltr" />
            </Field>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy || !token}>{busy ? "..." : "حفظ"}</button>
          </form>
        ) : null}
        <p className="small" style={{ textAlign: "center", marginTop: 14 }}><Link href="/login">تسجيل الدخول</Link></p>
      </div>
    </div>
  );
}
