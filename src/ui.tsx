import { useState, type ReactNode } from "react";

export function money(value: number | string | null | undefined) {
  if (value == null || value === "") return "—";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return `₹${value}`;
  return `₹${n.toLocaleString("en-IN")}`;
}

export function StatusPill({ value }: { value?: string | number | null }) {
  const raw = String(value ?? "—");
  const key = raw.toLowerCase();
  const tone =
    key === "pending" || key === "unpaid" || key === "unbilled"
      ? "status-pill status-pill--pending"
      : key === "approved" || key === "active" || key === "paid" || key === "ok" || key === "billed"
        ? "status-pill status-pill--ok"
        : key === "rejected" || key === "paused" || key === "disabled"
          ? "status-pill status-pill--bad"
          : "status-pill";
  return <span className={tone}>{raw}</span>;
}

export function CopyButton({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      className="copy-btn"
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        void navigator.clipboard.writeText(value).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        });
      }}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function IdText({ value }: { value?: string | null }) {
  if (!value) return <span className="muted">—</span>;
  const short = value.length > 10 ? `${value.slice(0, 8)}…` : value;
  return (
    <span className="id-text" title={value}>
      <code>{short}</code>
      <CopyButton value={value} label={`Copy ${value}`} />
    </span>
  );
}

export function LinkCopy({ url, label = "Copy tracking link" }: { url: string; label?: string }) {
  let host = url;
  try {
    const parsed = new URL(url);
    host = `${parsed.host}${parsed.pathname}`;
  } catch {
    host = url;
  }
  return (
    <span className="link-copy">
      <a className="table-link" href={url} target="_blank" rel="noreferrer" title={url}>
        {host}
      </a>
      <CopyButton value={url} label={label} />
    </span>
  );
}

export function CopyRow({
  title,
  value,
  copyLabel,
}: {
  title: string;
  value: string;
  copyLabel: string;
}) {
  return (
    <div className="copy-row">
      <strong>{title}</strong>
      <div className="copy-row__value">
        <code title={value}>{value}</code>
        <CopyButton value={value} label={copyLabel} />
      </div>
    </div>
  );
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <p className="muted empty">{children}</p>
      {action}
    </div>
  );
}
