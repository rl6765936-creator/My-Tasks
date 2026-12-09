// המשימות שלי: רשימה עם סינון לפי מצב וקטגוריה, והוספה, עריכה, מחיקה וסימון ידניים.
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Navigate } from "../App";
import { RobotAvatar } from "../components/Robot";
import TaskForm from "../components/TaskForm";
import { IconAssistant, IconCheck, IconClock, IconEdit, IconFlag, IconPlus, IconRepeat, IconTrash } from "../components/icons";
import { Chip, ErrorBox, ProgressBar, Spinner } from "../components/ui";
import { CATEGORIES, api, type Category, type Priority, type TaskView } from "../lib/api";
import { daysUntil, fmtDate, fmtHours, fmtTime, taskColor } from "../lib/format";
import { useLoad } from "../lib/useLoad";

type Filter = "active" | "pending" | "overdue" | "done";
const FILTERS: Filter[] = ["active", "pending", "overdue", "done"];
const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, important: 1, normal: 2, low: 3 };
const PRIORITY_TONE = { urgent: "rose", important: "gold", normal: "brand", low: "slate" } as const;
const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

function matches(task: TaskView, f: Filter) {
  if (f === "done") return task.status === "done";
  if (task.status !== "active") return false;
  if (f === "overdue") return task.is_overdue;
  if (f === "pending") return !task.is_overdue;
  return true;
}

export default function TasksPage({ navigate }: { navigate: Navigate }) {
  const { t, i18n } = useTranslation();
  const { data, error, loading, reload } = useLoad(() => api.tasks(true), [i18n.language]);
  const [filter, setFilter] = useState<Filter>("active");
  const [category, setCategory] = useState<Category | "all">("all");
  const [form, setForm] = useState<{ task?: TaskView } | null>(null);
  const [toast, setToast] = useState<{ text: string; draft?: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f, (data ?? []).filter((x) => matches(x, f)).length])) as Record<Filter, number>,
    [data],
  );

  const visible = useMemo(() => {
    const list = (data ?? []).filter((x) => matches(x, filter) && (category === "all" || x.category === category));
    return list.sort((a, b) => {
      if (filter === "done") return (b.completed_at ?? "").localeCompare(a.completed_at ?? "");
      if (a.is_overdue !== b.is_overdue) return a.is_overdue ? -1 : 1;
      if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      return (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999");
    });
  }, [data, filter, category]);

  const act = async (fn: () => Promise<unknown>, text: string) => {
    try {
      await fn();
      setToast({ text });
      reload();
    } catch (e) {
      setToast({ text: e instanceof Error ? e.message : String(e) });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="fade-in flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">{t("tasks.title")}</h1>
          <p className="mt-1 text-ink-soft">{t("tasks.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-soft" onClick={() => navigate("chat")}>
            <IconAssistant size={18} />
            {t("tasks.askAssistant")}
          </button>
          <button className="btn-primary" onClick={() => setForm({})}>
            <IconPlus size={18} />
            {t("tasks.newTask")}
          </button>
        </div>
      </header>

      {/* סינון */}
      <div className="fade-in flex flex-col gap-3">
        <div className="flex flex-wrap gap-2" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`flex items-center gap-2 rounded-(--radius-control) px-4 py-2 text-sm font-medium transition duration-200 ${
                filter === f ? "bg-surface text-teal-deep shadow-(--shadow-soft) ring-1 ring-line/60" : "text-ink-soft hover:bg-surface/60"
              }`}
            >
              {t(`tasks.filters.${f}`)}
              <span className={`rounded-full px-2 text-xs ${
                f === "overdue" && counts[f] > 0 ? "bg-danger-soft text-danger" : filter === f ? "bg-turquoise-soft" : "bg-cream-deep"
              }`}>
                {counts[f] ?? 0}
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["all", ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`rounded-full px-3 py-1 text-xs transition ${
                category === c ? "bg-teal text-white" : "bg-surface text-ink-soft ring-1 ring-line hover:text-ink"
              }`}
            >
              {c === "all" ? t("tasks.allCategories") : t(`tasks.category.${c}`)}
            </button>
          ))}
        </div>
      </div>

      {loading && !data && <Spinner />}
      {error ? <ErrorBox error={error} onRetry={reload} /> : null}

      {data && visible.length === 0 && (
        <div className="card fade-in flex flex-col items-center gap-4 py-10 text-center">
          <RobotAvatar size={72} />
          <p className="max-w-sm text-ink-soft">{t(data.length === 0 ? "tasks.emptyAll" : "tasks.empty")}</p>
          {data.length === 0 && (
            <button className="btn-primary" onClick={() => setForm({})}>
              <IconPlus size={18} /> {t("tasks.newTask")}
            </button>
          )}
        </div>
      )}

      <ul className="grid gap-4 md:grid-cols-2">
        {visible.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            onEdit={() => setForm({ task })}
            onToggle={() =>
              task.status === "done"
                ? act(() => api.reopenTask(task.id), t("tasks.updated"))
                : act(() => api.completeTask(task.id), t("tasks.completed"))
            }
            onDelete={() => act(() => api.deleteTask(task.id), t("tasks.deleted"))}
            onSchedule={() => navigate("chat", t("tasks.scheduleDraft", { task: task.title }))}
          />
        ))}
      </ul>

      {form && (
        <TaskForm
          task={form.task}
          onClose={() => setForm(null)}
          onSaved={(saved, created) => {
            setForm(null);
            const needsTime = created && saved.task_type !== "open";
            setToast({
              text: t(created ? (needsTime ? "tasks.savedSchedule" : "tasks.saved") : "tasks.updated"),
              draft: needsTime ? t("tasks.scheduleDraft", { task: saved.title }) : undefined,
            });
            reload();
          }}
        />
      )}

      {toast && (
        <div className="fade-in fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-charcoal px-4 py-3 text-sm text-white shadow-(--shadow-lift) md:bottom-8" role="status">
          <RobotAvatar size={30} ring={false} />
          <span className="flex-1 leading-6">{toast.text}</span>
          {toast.draft && (
            <button className="shrink-0 font-medium text-turquoise hover:underline" onClick={() => navigate("chat", toast.draft)}>
              {t("tasks.scheduleWithAssistant")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function recurrenceText(task: TaskView, t: (k: string, o?: Record<string, unknown>) => string, weekdays: string[]) {
  const rule = task.recurrence_rule ?? "";
  let text = t("tasks.every.other");
  if (rule.includes("FREQ=DAILY")) text = t("tasks.every.daily");
  else if (rule.includes("FREQ=WEEKLY")) {
    const day = BYDAY.indexOf(/BYDAY=([A-Z]{2})/.exec(rule)?.[1] ?? "");
    text = day >= 0 ? t("tasks.every.weekly", { day: weekdays[day] }) : t("tasks.every.other");
  } else if (rule.includes("FREQ=MONTHLY")) {
    const day = /BYMONTHDAY=(\d+)/.exec(rule)?.[1];
    text = day ? t("tasks.every.monthly", { day }) : t("tasks.every.other");
  }
  return task.occurrence_time ? `${text} ${t("tasks.at", { time: task.occurrence_time.slice(0, 5) })}` : text;
}

function TaskCard({ task, onEdit, onToggle, onDelete, onSchedule }: {
  task: TaskView; onEdit: () => void; onToggle: () => void; onDelete: () => void; onSchedule: () => void;
}) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const done = task.status === "done";
  const total = task.estimated_minutes || 0;
  const doneMin = Math.max(0, total - (task.remaining_minutes ?? total));
  const left = task.deadline ? daysUntil(task.deadline) : null;
  const color = taskColor(task.id);
  const unscheduled = !done && task.task_type === "scheduled" && (task.remaining_minutes ?? 0) > task.scheduled_minutes + 15;
  const weekdays = t("weekdays", { returnObjects: true }) as string[];

  return (
    <li className={`card-interactive fade-in group relative flex flex-col gap-3 overflow-hidden ${done ? "opacity-70" : ""}`}>
      <span className="absolute inset-y-0 start-0 w-1.5" style={{ background: task.is_overdue ? "var(--color-danger)" : color }} />

      <div className="flex items-start gap-3">
        <button
          onClick={onToggle}
          title={t(done ? "tasks.reopen" : "tasks.markDone")}
          aria-label={t(done ? "tasks.reopen" : "tasks.markDone")}
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-2 transition duration-200 ${
            done ? "bg-teal text-white ring-teal" : "text-transparent ring-line hover:bg-turquoise-soft hover:text-teal hover:ring-turquoise"
          }`}
        >
          <IconCheck size={16} />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className={`font-semibold leading-snug text-ink ${done ? "line-through decoration-ink-faint/60" : ""}`}>{task.title}</h3>
          {task.description && <p className="mt-0.5 line-clamp-2 text-sm text-ink-soft">{task.description}</p>}
        </div>
        <div className="flex shrink-0 gap-0.5 opacity-100 transition md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          <button onClick={onEdit} className="rounded-full p-2 text-ink-faint hover:bg-cream hover:text-teal" title={t("tasks.edit")} aria-label={t("tasks.edit")}>
            <IconEdit size={17} />
          </button>
          <button onClick={() => setConfirming(true)} className="rounded-full p-2 text-ink-faint hover:bg-danger-soft hover:text-danger" title={t("tasks.delete")} aria-label={t("tasks.delete")}>
            <IconTrash size={17} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 ps-10">
        <Chip tone={PRIORITY_TONE[task.priority]}>{t(`tasks.priority.${task.priority}`)}</Chip>
        <Chip>{t(`tasks.category.${task.category}`)}</Chip>
        {task.task_type === "scheduled" && task.work_style === "exam" && <Chip tone="brand">{t("tasks.styleExam")}</Chip>}
        {task.postponed_count >= 2 && <Chip tone="amber">{t("tasks.postponed", { count: task.postponed_count })}</Chip>}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 ps-10 text-xs text-ink-soft">
        {task.deadline && (
          <span className={`flex items-center gap-1 ${task.is_overdue ? "font-medium text-danger" : ""}`}>
            <IconFlag size={14} />
            {fmtDate(task.deadline)} {fmtTime(task.deadline)}
            {!done && left !== null && (
              <span>· {task.is_overdue ? t("common.overdue") : left <= 0 ? t("common.today") : left === 1 ? t("common.tomorrow") : t("common.inDays", { count: left })}</span>
            )}
          </span>
        )}
        {total > 0 && (
          <span className="flex items-center gap-1"><IconClock size={14} />{t("tasks.duration", { value: fmtHours(total) })}</span>
        )}
        {task.task_type === "recurring" && (
          <span className="flex items-center gap-1"><IconRepeat size={14} />{recurrenceText(task, t, weekdays)}</span>
        )}
      </div>

      {task.task_type === "scheduled" && total > 0 && !done && (
        <div className="ps-10">
          <ProgressBar total={total} parts={[
            { value: doneMin, color: "var(--color-teal)" },
            { value: Math.min(task.scheduled_minutes, total - doneMin), color: "var(--color-mint)" },
          ]} />
          <div className="mt-1.5 flex justify-between text-[0.72rem] text-ink-faint">
            <span>{t("tasks.done", { done: fmtHours(doneMin), total: fmtHours(total) })}</span>
            {unscheduled ? (
              <button onClick={onSchedule} className="font-medium text-teal hover:underline">{t("tasks.scheduleWithAssistant")} ←</button>
            ) : (
              <span>{t("tasks.planned", { value: fmtHours(task.scheduled_minutes) })}</span>
            )}
          </div>
        </div>
      )}

      {task.assumptions.length > 0 && (
        <details className="ps-10 text-xs text-ink-soft">
          <summary className="cursor-pointer text-ink-faint">{t("tasks.assumptions")}</summary>
          <ul className="mt-1 list-disc ps-5">
            {task.assumptions.map((a, i) => <li key={i}>{a}</li>)}
          </ul>
        </details>
      )}

      {confirming && (
        <div className="fade-in flex flex-wrap items-center gap-2 rounded-2xl bg-danger-soft p-3 text-sm text-danger">
          <span className="flex-1">{t("tasks.confirmDelete")}</span>
          <button className="btn-ghost !py-1.5" onClick={() => setConfirming(false)}>{t("tasks.cancel")}</button>
          <button className="btn !bg-danger !py-1.5 text-white" onClick={() => { setConfirming(false); onDelete(); }}>{t("tasks.confirmYes")}</button>
        </div>
      )}
    </li>
  );
}
