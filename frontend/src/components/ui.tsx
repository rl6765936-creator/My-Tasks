// רכיבי ממשק בסיסיים של My Tasks. כולם בנויים על ה-tokens שב-index.css.
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "../lib/api";

export function Card({ title, icon, children, className = "", action, subtitle }: {
  title?: string; icon?: ReactNode; children: ReactNode; className?: string; action?: ReactNode; subtitle?: string;
}) {
  return (
    <section className={`card fade-in ${className}`}>
      {title && (
        <header className="mb-4 flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
              {icon && <span className="text-teal" aria-hidden>{icon}</span>}
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-ink-faint">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

type Tone = "brand" | "emerald" | "amber" | "sky" | "rose" | "slate" | "gold";

export function Stat({ label, value, tone = "brand", icon }: { label: string; value: ReactNode; tone?: Tone; icon?: ReactNode }) {
  const tones: Record<Tone, string> = {
    brand: "bg-turquoise-soft text-teal-deep",
    sky: "bg-turquoise-soft text-teal-deep",
    emerald: "bg-success-soft text-success",
    amber: "bg-warning-soft text-warning",
    gold: "bg-sand-soft text-warning",
    rose: "bg-danger-soft text-danger",
    slate: "bg-cream text-ink-soft",
  };
  return (
    <div className="card fade-in flex items-center gap-3 !p-4">
      {icon && <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${tones[tone]}`}>{icon}</span>}
      <div>
        <div className="text-2xl font-semibold leading-none text-ink">{value}</div>
        <div className="mt-1 text-xs text-ink-soft">{label}</div>
      </div>
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-3 py-6 text-ink-soft" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      {label ?? t("common.loading")}
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  const message =
    error instanceof ApiError && error.code === "server_unreachable"
      ? t("common.serverDown")
      : error instanceof ApiError && error.code === "missing_api_key"
        ? t("chat.missingKey")
        : error instanceof Error
          ? error.message
          : String(error);
  return (
    <div className="fade-in flex items-center justify-between gap-3 rounded-(--radius-card) bg-danger-soft p-4 text-sm text-danger ring-1 ring-danger/15">
      <span>{message}</span>
      {onRetry && (
        <button className="btn-ghost" onClick={onRetry}>
          {t("common.retry")}
        </button>
      )}
    </div>
  );
}

export function ProgressBar({ parts, total }: { parts: { value: number; color: string }[]; total: number }) {
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-cream-deep">
      {parts.map((p, i) => (
        <div
          key={i}
          style={{ width: `${total ? Math.min(100, (p.value / total) * 100) : 0}%`, background: p.color }}
          className="h-full transition-all duration-700 ease-out"
        />
      ))}
    </div>
  );
}

/** טבעת התקדמות מונפשת. value בין 0 ל-1. */
export function ProgressRing({ value, size = 132, stroke = 12, children }: {
  value: number; size?: number; stroke?: number; children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-mint)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#ring-grad)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)}
          style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)" }}
        />
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--color-turquoise)" />
            <stop offset="100%" stopColor="var(--color-teal)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

export function Chip({ children, tone = "slate" }: { children: ReactNode; tone?: Tone }) {
  const tones: Record<Tone, string> = {
    slate: "bg-cream text-ink-soft",
    brand: "bg-turquoise-soft text-teal-deep",
    sky: "bg-turquoise-soft text-teal-deep",
    emerald: "bg-success-soft text-success",
    amber: "bg-warning-soft text-warning",
    gold: "bg-sand-soft text-warning",
    rose: "bg-danger-soft text-danger",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

/** תווית שמסמנת בבירור מה מקור המידע: חישוב, הצעה של העוזר, או נתוני דוגמה. */
export function SourceTag({ kind }: { kind: "computed" | "ai" | "mock" }) {
  const { t } = useTranslation();
  const style = {
    computed: "bg-cream text-ink-faint",
    ai: "bg-turquoise-soft text-teal-deep",
    mock: "bg-sand-soft text-warning ring-1 ring-sand",
  }[kind];
  return <span className={`rounded-full px-2 py-0.5 text-[0.68rem] font-medium ${style}`}>{t(`source.${kind}`)}</span>;
}
