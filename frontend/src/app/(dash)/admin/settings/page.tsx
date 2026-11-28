"use client";

import { useEffect, useState } from "react";
import { API_BASE, api, apiMessage, getToken } from "@/lib/api";
import { Alert, Card, Loader } from "@/components/ui";

type S = { school_name: string; school_tagline: string; logo_url: string; primary_color: string };

export default function SchoolSettings() {
  const [s, setS] = useState<S | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    api<S>("/settings").then(setS).catch((e) => setErr(apiMessage(e)));
  }, []);

  async function save() {
    setErr(""); setMsg("");
    try {
      await api("/admin/settings", { method: "PUT", body: s });
      setMsg("تم الحفظ. حدّث الصفحة لتشوف التغيير.");
    } catch (e) {
      setErr(apiMessage(e));
    }
  }

  async function backup() {
    setErr("");
    try {
      const r = await fetch(`${API_BASE}/admin/backup`, { headers: { Authorization: `Bearer ${getToken()}`, Accept: "application/json" } });
      if (!r.ok) throw new Error("فشل التحميل");
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr(apiMessage(e));
    }
  }

  if (!s) return err ? <Alert type="error">{err}</Alert> : <Loader />;
  const set = (k: keyof S, v: string) => setS({ ...s, [k]: v });

  return (
    <div className="stack">
      {err ? <Alert type="error">{err}</Alert> : null}
      {msg ? <Alert type="success">{msg}</Alert> : null}
      <Card title="هوية المدرسة">
        <label className="label">اسم المدرسة</label>
        <input className="input" value={s.school_name} onChange={(e) => set("school_name", e.target.value)} />
        <label className="label" style={{ marginTop: 8 }}>الوصف القصير</label>
        <input className="input" value={s.school_tagline} onChange={(e) => set("school_tagline", e.target.value)} />
        <label className="label" style={{ marginTop: 8 }}>رابط الشعار (صورة)</label>
        <input className="input" dir="ltr" placeholder="https://..." value={s.logo_url} onChange={(e) => set("logo_url", e.target.value)} />
        <label className="label" style={{ marginTop: 8 }}>اللون الأساسي</label>
        <input type="color" value={s.primary_color} onChange={(e) => set("primary_color", e.target.value)} />
        <div style={{ marginTop: 12 }}><button className="btn btn-primary" onClick={save}>حفظ</button></div>
      </Card>
      <Card title="نسخة احتياطية">
        <p className="small muted">تحميل كل بيانات المنصة كملف JSON (من غير كلمات السر).</p>
        <button className="btn btn-ghost" onClick={backup}>⬇️ تحميل نسخة احتياطية</button>
      </Card>
    </div>
  );
}
