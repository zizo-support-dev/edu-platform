"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { apiMessage } from "@/lib/api";
import { roleHome } from "@/lib/format";
import { Alert, Field } from "@/components/ui";

export default function SignupPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (form.password.length < 8) {
      setError("كلمة المرور لازم ٨ حروف على الأقل");
      return;
    }
    if (form.password !== form.confirm) {
      setError("كلمتا المرور مش متطابقتين");
      return;
    }

    setBusy(true);
    try {
      const res = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        password_confirmation: form.confirm,
      });

      if (res.pending_approval) {
        setPending(true);
      } else {
        router.replace(roleHome(res.user.role));
      }
    } catch (err) {
      setError(apiMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo">🎓</div>
        <h2 style={{ margin: 0, fontSize: 22 }}>إنشاء حساب طالب</h2>
        <p className="muted small" style={{ marginTop: 4, marginBottom: 20 }}>
          املا بياناتك، وبعد ما الإدارة توافق على الحساب تقدر تدخل وتشوف موادك وواجباتك وامتحاناتك
        </p>

        {pending ? (
          <>
            <Alert type="success">
              تم إنشاء حسابك بنجاح ✅ <br />
              استنى موافقة الإدارة، وبعدها تقدر تسجل دخول بنفس البريد وكلمة المرور.
            </Alert>
            <Link className="btn btn-primary btn-block" href="/login" style={{ marginTop: 12 }}>
              رجوع لصفحة الدخول
            </Link>
          </>
        ) : (
          <>
            {error ? <Alert type="error">{error}</Alert> : null}

            <form onSubmit={submit}>
              <Field label="الاسم بالكامل">
                <input
                  className="input"
                  value={form.name}
                  onChange={set("name")}
                  placeholder="مثال: أحمد محمد"
                  required
                  minLength={3}
                />
              </Field>
              <Field label="البريد الإلكتروني">
                <input
                  className="input"
                  type="email"
                  value={form.email}
                  onChange={set("email")}
                  placeholder="name@example.com"
                  required
                  dir="ltr"
                />
              </Field>
              <Field label="رقم الموبايل (اختياري)">
                <input
                  className="input"
                  value={form.phone}
                  onChange={set("phone")}
                  placeholder="01xxxxxxxxx"
                  dir="ltr"
                />
              </Field>
              <Field label="كلمة المرور">
                <input
                  className="input"
                  type="password"
                  value={form.password}
                  onChange={set("password")}
                  placeholder="٨ حروف على الأقل"
                  required
                  minLength={8}
                  dir="ltr"
                />
              </Field>
              <Field label="تأكيد كلمة المرور">
                <input
                  className="input"
                  type="password"
                  value={form.confirm}
                  onChange={set("confirm")}
                  placeholder="••••••••"
                  required
                  minLength={8}
                  dir="ltr"
                />
              </Field>
              <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
                {busy ? "بنعمل الحساب..." : "إنشاء الحساب"}
              </button>
            </form>

            <p className="small muted" style={{ textAlign: "center", marginTop: 16, marginBottom: 0 }}>
              عندك حساب بالفعل؟ <Link href="/login" style={{ fontWeight: 700 }}>سجّل دخول</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
