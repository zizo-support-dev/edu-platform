"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { apiMessage } from "@/lib/api";
import { roleHome } from "@/lib/format";
import { Alert, Field } from "@/components/ui";

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace(roleHome(user.role));
  }, [loading, user, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const me = await login(email.trim(), password);
      router.replace(roleHome(me.role));
    } catch (err) {
      setError(apiMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const quick = (mail: string) => {
    setEmail(mail);
    setPassword("Passw0rd!");
    setError("");
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo">🎓</div>
        <h2 style={{ margin: 0, fontSize: 22 }}>منصة التعليم</h2>
        <p className="muted small" style={{ marginTop: 4, marginBottom: 20 }}>
          سجل دخولك للوصول للوحة التحكم الخاصة بك
        </p>

        {error ? <Alert type="error">{error}</Alert> : null}

        <form onSubmit={submit}>
          <Field label="البريد الإلكتروني">
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
              dir="ltr"
            />
          </Field>
          <Field label="كلمة المرور">
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              dir="ltr"
            />
          </Field>
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
            {busy ? "بندخل..." : "تسجيل الدخول"}
          </button>
        </form>

        <p className="small" style={{ textAlign: "center", marginTop: 10 }}><Link href="/forgot-password">نسيت كلمة المرور؟</Link></p>
        <p className="small muted" style={{ textAlign: "center", marginTop: 14, marginBottom: 14 }}>
          ما عندك حساب؟ <Link href="/signup" style={{ fontWeight: 700 }}>اعمل حساب طالب</Link>
        </p>

        <div className="demo-box">
          <div style={{ marginBottom: 6 }}>
            <b>حسابات تجريبية</b> — كلمة المرور كلها: <b dir="ltr">Passw0rd!</b>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => quick("owner@edu.test")}>مدير النظام</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => quick("admin@edu.test")}>أدمن</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => quick("teacher1@edu.test")}>معلم</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => quick("student1@edu.test")}>طالب</button>
          </div>
        </div>
      </div>
    </div>
  );
}
