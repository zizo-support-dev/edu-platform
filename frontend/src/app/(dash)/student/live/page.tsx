"use client";

import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { LiveSession } from "@/lib/types";
import { Alert, Badge, Card, Empty, Loader } from "@/components/ui";
import { fmtDateTime } from "@/lib/format";

export default function StudentLivePage() {
  const [items, setItems] = useState<LiveSession[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<LiveSession[]>("/student/live-sessions")
      .then(setItems)
      .catch((e) => setError(apiMessage(e)));
  }, []);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!items) return <Loader />;

  const now = Date.now();
  const upcoming = items.filter((s) => s.starts_at && new Date(s.starts_at).getTime() + s.duration_minutes * 60000 >= now);
  const past = items.filter((s) => !upcoming.includes(s));

  const renderCard = (s: LiveSession) => (
    <div key={s.id} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 14 }}>
      <div className="between">
        <div>
          <div className="row" style={{ gap: 8 }}>
            <b>{s.icon} {s.title}</b>
            <Badge tone="info">{s.subject}</Badge>
            {s.status === "live" ? <Badge tone="danger">شغالة الآن</Badge> : s.status === "ended" ? <Badge>انتهت</Badge> : null}
          </div>
          <div className="small muted" style={{ marginTop: 4 }}>
            {fmtDateTime(s.starts_at)} • {s.duration_minutes} دقيقة {s.teacher ? `• ${s.teacher}` : ""}
          </div>
          {s.description ? <div className="small" style={{ marginTop: 4 }}>{s.description}</div> : null}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {s.recording_url ? <a className="btn btn-ghost btn-sm" href={s.recording_url} target="_blank" rel="noreferrer">🎞️ التسجيل</a> : null}
          <a className="btn btn-primary btn-sm" href={s.meeting_url} target="_blank" rel="noreferrer">دخول الحصة</a>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <Card title="الحصص القادمة" sub={`${upcoming.length} حصة`} className="section">
        {upcoming.length === 0 ? (
          <Empty icon="🎥" title="مفيش حصص قادمة" />
        ) : (
          <div style={{ display: "grid", gap: 10 }}>{upcoming.map(renderCard)}</div>
        )}
      </Card>

      {past.length > 0 ? (
        <Card title="حصص سابقة" sub={`${past.length} حصة`}>
          <div style={{ display: "grid", gap: 10 }}>{past.map(renderCard)}</div>
        </Card>
      ) : null}
    </>
  );
}
