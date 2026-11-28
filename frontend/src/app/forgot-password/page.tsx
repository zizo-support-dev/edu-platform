"use client";

import Link from "next/link";
import { useState } from "react";
import { api, apiMessage } from "@/lib/api";
import { Alert, Field } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/auth/forgot-password", { method: "POST", body: { email: email.trim() } });
      setNotice("لو الإيميل مسجل عندنا هيوصلك رابط الاستعادة، أو الإدارة هتتواصل معاك وتعمل لك كلمة مرور جديدة.");
    } catch (err) {
      setError(apiMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo">🔑</div>
        <h2 style={{ margin: 0, fontSize: 22 }}>نسيت كلمة المرور</h2>
        <p className="muted small" style={{ marginTop: 4, marginBottom: 20 }}>اكتب إيميلك وهنساعدك ترجع لحسابك</p>
        {error ? <Alert type="error">{error}</Alert> : null}
        {notice ? <Alert type="success">{notice}</Alert> : null}
        <form onSubmit={submit}>
          <Field label="البريد الإلكتروني">
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required dir="ltr" />
          </Field>
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? "..." : "إرسال"}</button>
        </form>
        <p className="small" style={{ textAlign: "center", marginTop: 14 }}><Link href="/login">رجوع لتسجيل الدخول</Link></p>
      </div>
    </div>
  );
}
