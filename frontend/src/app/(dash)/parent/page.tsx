"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import { Alert, Card, Empty, Loader, Stat } from "@/components/ui";

type Child = { id: number; name: string; email: string; subjects_count: number; average_percent: number | null; pending_assignments: number; missing_assignments: number };

export default function ParentHome() {
  const [children, setChildren] = useState<Child[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Child[]>("/parent/children").then(setChildren).catch((e) => setError(apiMessage(e))); }, []);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!children) return <Loader />;
  if (children.length === 0) {
    return <Card title="أبنائي"><Empty icon="👨‍👩‍👧" title="مفيش أبناء مربوطين بحسابك" text="اطلب من الإدارة ربط حسابك بحساب ابنك" /></Card>;
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {children.map((c) => (
        <Card key={c.id} title={c.name} sub={c.email} action={<Link className="btn btn-primary btn-sm" href={`/parent/children/${c.id}`}>التفاصيل</Link>}>
          <div className="grid grid-3">
            <Stat label="المعدل العام" value={c.average_percent !== null ? `${c.average_percent}%` : "—"} icon="🏆" tone="green" />
            <Stat label="واجبات مطلوبة" value={c.pending_assignments} icon="📝" tone="amber" />
            <Stat label="واجبات فاتت" value={c.missing_assignments} icon="⚠️" tone="red" />
          </div>
        </Card>
      ))}
    </div>
  );
}
