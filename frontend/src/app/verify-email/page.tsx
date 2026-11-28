"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import { Alert, Loader } from "@/components/ui";

export default function VerifyEmailPage() {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    api("/auth/verify-email", { method: "POST", body: { token } })
      .then(() => setState("ok"))
      .catch((e) => {
        setMsg(apiMessage(e));
        setState("error");
      });
  }, []);

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo">✉️</div>
        {state === "loading" ? <Loader /> : null}
        {state === "ok" ? <Alert type="success">تم تأكيد بريدك الإلكتروني.</Alert> : null}
        {state === "error" ? <Alert type="error">{msg}</Alert> : null}
        <p className="small" style={{ textAlign: "center", marginTop: 14 }}><Link href="/login">الذهاب للمنصة</Link></p>
      </div>
    </div>
  );
}
