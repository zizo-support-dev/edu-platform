"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import { Alert, Badge, Card, Empty, Loader } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

type Item = { id: number; type: string; title: string; body: string | null; link: string | null; read: boolean; created_at: string };

const ICON: Record<string, string> = { assignment: "📝", grade: "🏆", exam: "🧪", announcement: "📢", live: "🎥", registration: "🆕", password_request: "🔑" };

export default function NotificationsPage() {
  const [data, setData] = useState<{ items: Item[]; unread: number } | null>(null);
  const [error, setError] = useState("");

  const load = () => api<{ items: Item[]; unread: number }>("/notifications").then(setData).catch((e) => setError(apiMessage(e)));
  useEffect(() => { void load(); }, []);

  const readAll = async () => { await api("/notifications/read-all", { method: "POST" }); await load(); };
  const readOne = async (n: Item) => { if (!n.read) { await api(`/notifications/${n.id}/read`, { method: "POST" }); await load(); } };

  if (error) return <Alert type="error">{error}</Alert>;
  if (!data) return <Loader />;

  return (
    <Card
      title="الإشعارات"
      sub={data.unread ? `${data.unread} غير مقروء` : "كله مقروء"}
      action={data.unread ? <button className="btn btn-ghost btn-sm" onClick={readAll}>تعليم الكل كمقروء</button> : undefined}
    >
      {data.items.length === 0 ? (
        <Empty icon="🔔" title="مفيش إشعارات" />
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {data.items.map((n) => (
            <div key={n.id} className="row" style={{ gap: 10, padding: 10, borderRadius: 10, background: n.read ? "transparent" : "var(--primary-soft, #eef2ff)" }} onClick={() => readOne(n)}>
              <span style={{ fontSize: 22 }}>{ICON[n.type] ?? "🔔"}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{n.title} {!n.read ? <Badge tone="info">جديد</Badge> : null}</div>
                {n.body ? <div className="small muted">{n.body}</div> : null}
                <div className="small muted">{fmtDateTime(n.created_at)}</div>
              </div>
              {n.link ? <Link href={n.link} className="btn btn-ghost btn-sm">فتح</Link> : null}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
