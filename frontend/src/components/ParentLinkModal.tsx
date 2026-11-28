"use client";

import { useEffect, useState } from "react";
import { api, apiMessage } from "@/lib/api";
import type { User } from "@/lib/types";
import { Alert, Loader, Modal } from "./ui";

export function ParentLinkModal({ parent, onClose }: { parent: User | null; onClose: () => void }) {
  const [students, setStudents] = useState<User[] | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!parent) return;
    setStudents(null);
    setError("");
    Promise.all([
      api<{ items: User[] }>("/admin/users?role=student&per_page=500"),
      api<{ id: number }[]>(`/admin/parents/${parent.id}/children`),
    ])
      .then(([s, c]) => {
        setStudents(s.items);
        setSelected(c.map((x) => x.id));
      })
      .catch((e) => setError(apiMessage(e)));
  }, [parent]);

  const save = async () => {
    if (!parent) return;
    setBusy(true);
    try {
      await api(`/admin/parents/${parent.id}/children`, { method: "POST", body: { student_ids: selected } });
      onClose();
    } catch (e) {
      setError(apiMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const list = (students ?? []).filter((s) => !search || s.name.includes(search) || s.email.includes(search));

  return (
    <Modal
      open={!!parent}
      title={`أبناء ${parent?.name ?? ""}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>إلغاء</button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>حفظ</button>
        </>
      }
    >
      {error ? <Alert type="error">{error}</Alert> : null}
      {!students ? (
        <Loader />
      ) : (
        <>
          <input className="input" placeholder="بحث عن طالب" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 10 }} />
          <div style={{ maxHeight: 300, overflow: "auto", display: "grid", gap: 6 }}>
            {list.map((s) => (
              <label key={s.id} className="row" style={{ gap: 8 }}>
                <input
                  type="checkbox"
                  checked={selected.includes(s.id)}
                  onChange={(e) => setSelected((cur) => (e.target.checked ? [...cur, s.id] : cur.filter((x) => x !== s.id)))}
                />
                <span>{s.name}</span>
                <span className="small muted" dir="ltr">{s.email}</span>
              </label>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}
