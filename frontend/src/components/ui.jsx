import { useEffect, useId } from "react";
import { AlertCircle, CheckCircle2, Clock, Eye, Loader2, X, XCircle } from "lucide-react";
import { APPLICATION_STATUS, JOB_STATUS, matchLevel, scoreLevel } from "../lib/format.js";

export function Spinner({ className = "h-5 w-5" }) {
  return <Loader2 className={`animate-spin text-brand-600 ${className}`} aria-hidden />;
}

export function PageLoader({ label = "Đang tải..." }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-sm text-ink-muted">
      <Spinner className="h-7 w-7" />
      {label}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      {Icon && (
        <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Icon className="h-6 w-6" aria-hidden />
        </div>
      )}
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {children && <p className="mt-1.5 max-w-md text-sm text-ink-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="flex-1">
        <p className="font-semibold">Không tải được dữ liệu</p>
        <p className="mt-0.5">{error?.message}</p>
      </div>
      {onRetry && (
        <button className="btn btn-sm btn-secondary" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  );
}

export function Alert({ tone = "info", title, children, className = "" }) {
  const tones = {
    info: "border-brand-200 bg-brand-50 text-brand-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    error: "border-red-200 bg-red-50 text-red-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  };
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div className={`flex gap-3 rounded-xl border p-3.5 text-sm ${tones[tone]} ${className}`} role="alert">
      <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? "mt-0.5" : ""}>{children}</div>
      </div>
    </div>
  );
}

const BADGE_TONES = {
  slate: "bg-slate-100 text-slate-700",
  blue: "bg-blue-50 text-blue-700",
  green: "bg-emerald-50 text-emerald-700",
  red: "bg-red-50 text-red-700",
  amber: "bg-amber-50 text-amber-800",
  brand: "bg-brand-50 text-brand-800",
};

export function Badge({ tone = "slate", icon: Icon, children, className = "" }) {
  return (
    <span className={`badge ${BADGE_TONES[tone]} ${className}`}>
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
      {children}
    </span>
  );
}

const STATUS_ICONS = { pending: Clock, reviewed: Eye, accepted: CheckCircle2, rejected: XCircle };

// Trạng thái luôn có icon + chữ, không chỉ dựa vào màu
export function ApplicationStatusBadge({ status }) {
  const s = APPLICATION_STATUS[status] ?? APPLICATION_STATUS.pending;
  return (
    <Badge tone={s.tone} icon={STATUS_ICONS[status] ?? Clock}>
      {s.label}
    </Badge>
  );
}

const JOB_STATUS_ICONS = { pending_review: Clock, open: CheckCircle2, closed: XCircle, rejected: AlertCircle };

export function JobStatusBadge({ status }) {
  const s = JOB_STATUS[status] ?? { label: "Không xác định", tone: "slate" };
  return (
    <Badge tone={s.tone} icon={JOB_STATUS_ICONS[status]}>
      {s.label}
    </Badge>
  );
}

// Meter: phần tô mang mức độ (tốt / khá / cần cải thiện), rãnh là bậc nhạt của cùng dải màu
const METER_TONES = {
  good: { fill: "bg-brand-600", track: "bg-brand-100" },
  fair: { fill: "bg-amber-500", track: "bg-amber-100" },
  low: { fill: "bg-red-500", track: "bg-red-100" },
  neutral: { fill: "bg-brand-600", track: "bg-brand-100" },
};

export function Meter({ value, max = 100, tone, size = "md", label }) {
  const percent = Math.max(0, Math.min(100, (value / max) * 100));
  const t = METER_TONES[tone ?? scoreLevel(percent).tone];
  return (
    <div
      className={`w-full overflow-hidden rounded-full ${t.track} ${size === "sm" ? "h-1.5" : "h-2"}`}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
    >
      <div className={`h-full rounded-full ${t.fill} transition-[width] duration-500`} style={{ width: `${percent}%` }} />
    </div>
  );
}

export function LevelTag({ percent, kind = "score" }) {
  const level = kind === "match" ? matchLevel(percent) : scoreLevel(percent);
  const tone = (kind === "match" ? { good: "brand", fair: "blue", low: "slate" } : { good: "brand", fair: "amber", low: "red" })[level.tone];
  return <Badge tone={tone}>{level.label}</Badge>;
}

export function StatTile({ label, value, sub, icon: Icon }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-ink-muted">{label}</p>
        {Icon && (
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <Icon className="h-[18px] w-[18px]" aria-hidden />
          </span>
        )}
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight text-ink">{value}</p>
      {sub && <p className="mt-1 text-xs text-ink-muted">{sub}</p>}
    </div>
  );
}

export function SkillChips({ skills, max, tone = "default" }) {
  if (!skills?.length) return null;
  const shown = max ? skills.slice(0, max) : skills;
  const extra = skills.length - shown.length;
  const styles = {
    default: "border-slate-200 bg-slate-50 text-ink-soft",
    good: "border-brand-200 bg-brand-50 text-brand-800",
    missing: "border-amber-200 bg-amber-50 text-amber-900",
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((s) => {
        const name = typeof s === "string" ? s : s.display_name || s.name;
        const key = typeof s === "string" ? s : s.name;
        return (
          <span key={key} className={`chip ${styles[tone]}`}>
            {tone === "good" && "✓ "}
            {tone === "missing" && "+ "}
            {name}
          </span>
        );
      })}
      {extra > 0 && <span className="chip border-slate-200 bg-white text-ink-muted">+{extra}</span>}
    </div>
  );
}

export function Field({ label, hint, error, children, htmlFor }) {
  return (
    <div>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p> : hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, size = "md" }) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  const widths = { md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative flex max-h-[92vh] w-full ${widths[size]} flex-col rounded-t-2xl bg-white shadow-lift sm:rounded-2xl`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <h2 id={titleId} className="text-base font-bold text-ink">
            {title}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Đóng">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="inline-flex min-w-full gap-1 border-b border-slate-200 sm:min-w-0" role="tablist">
        {tabs.map((tab) => {
          const active = tab.value === value;
          return (
            <button
              key={tab.value}
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.value)}
              className={`-mb-px whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                active ? "border-brand-600 text-brand-700" : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className={`ml-2 rounded-full px-1.5 py-0.5 text-xs ${active ? "bg-brand-50 text-brand-700" : "bg-slate-100 text-slate-600"}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions, eyebrow }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-2">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
