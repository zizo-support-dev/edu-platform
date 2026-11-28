"use client";

import type { ReactNode } from "react";

export function Loader({ label = "جاري التحميل..." }: { label?: string }) {
  return (
    <div className="loading">
      <div style={{ display: "grid", placeItems: "center", gap: 10 }}>
        <div className="spinner" />
        <span className="small">{label}</span>
      </div>
    </div>
  );
}

export function Empty({ icon = "📭", title, text }: { icon?: string; title: string; text?: string }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <div style={{ fontWeight: 700, color: "var(--text)" }}>{title}</div>
      {text ? <div className="small" style={{ marginTop: 4 }}>{text}</div> : null}
    </div>
  );
}

export function Alert({ type = "info", children }: { type?: "info" | "error" | "success"; children: ReactNode }) {
  const cls = type === "error" ? "alert alert-error" : type === "success" ? "alert alert-success" : "alert alert-info";
  return <div className={cls}>{children}</div>;
}

export function Badge({ tone = "default", children }: { tone?: "default" | "success" | "warn" | "danger" | "info"; children: ReactNode }) {
  const map = {
    default: "badge",
    success: "badge badge-success",
    warn: "badge badge-warn",
    danger: "badge badge-danger",
    info: "badge badge-info",
  } as const;
  return <span className={map[tone]}>{children}</span>;
}

export function Stat({
  label,
  value,
  icon,
  tone = "primary",
  hint,
}: {
  label: string;
  value: ReactNode;
  icon: string;
  tone?: "primary" | "green" | "amber" | "red";
  hint?: string;
}) {
  const cls = tone === "green" ? "card stat green" : tone === "amber" ? "card stat amber" : tone === "red" ? "card stat red" : "card stat";
  return (
    <div className={cls}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <span className="stat-value">{value}</span>
      {hint ? <span className="small muted">{hint}</span> : null}
    </div>
  );
}

export function Card({
  title,
  sub,
  action,
  children,
  className = "",
}: {
  title?: string;
  sub?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={"card " + className}>
      {title ? (
        <div className="card-head">
          <div>
            <h3 className="card-title">{title}</h3>
            {sub ? <div className="card-sub">{sub}</div> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={wide ? { maxWidth: 760 } : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="between" style={{ marginBottom: 12 }}>
          <h3>{title}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose} type="button">
            إغلاق
          </button>
        </div>
        {children}
        {footer ? <div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}>{footer}</div> : null}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="progress">
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
