// טופס יצירה ועריכה ידנית של משימה, בחלון צף.
// המשימה נשמרת מיד. שיבוץ זמנים בלוח לא קורה כאן: הוא עובר דרך העוזר, שמציע ומחכה לאישור.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ApiError, CATEGORIES, PRIORITIES, api, type Category, type Priority, type TaskInput, type TaskType, type TaskView } from "../lib/api";
import { addDays, israelIso, israelParts, todayIso } from "../lib/format";
import { IconPlus } from "./icons";

const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
type Freq = "daily" | "weekly" | "monthly";

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="text-xs text-ink-faint">{hint}</span>}
    </label>
  );
}

/** בחירה אחת מתוך כמה, בכפתורים מעוגלים. */
function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`rounded-full px-3.5 py-1.5 text-sm transition duration-200 ${
              value === o.value
                ? "bg-primary text-white shadow-(--shadow-glow)"
                : "bg-cream text-ink-soft ring-1 ring-line hover:bg-mint-soft hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function TaskForm({ task, onClose, onSaved }: {
  task?: TaskView; onClose: () => void; onSaved: (saved: TaskView, created: boolean) => void;
}) {
  const { t } = useTranslation();
  const editing = Boolean(task);
  const initialDeadline = task?.deadline ? israelParts(task.deadline) : { date: addDays(todayIso(), 7), time: "18:00" };

  const [title, setTitle] = useState(task?.title ?? "");
  const [type, setType] = useState<TaskType>(task?.task_type ?? "scheduled");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "normal");
  const [category, setCategory] = useState<Category>(task?.category ?? "other");
  const [workStyle, setWorkStyle] = useState<"assignment" | "exam">(task?.work_style ?? "assignment");
  const [date, setDate] = useState(initialDeadline.date);
  const [time, setTime] = useState(initialDeadline.time);
  const [hours, setHours] = useState(task?.estimated_minutes ? String(task.estimated_minutes / 60) : "2");
  const [freq, setFreq] = useState<Freq>("weekly");
  const [weekday, setWeekday] = useState(new Date().getDay());
  const [occTime, setOccTime] = useState("09:00");
  const [occMinutes, setOccMinutes] = useState("60");
  const [startDate, setStartDate] = useState(todayIso());
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  // למשימה עם מפגשים מתוכננים, מועד ומשך משתנים רק דרך העוזר
  const planningLocked = editing && (task?.scheduled_minutes ?? 0) > 0;

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const validate = (): string => {
    if (!title.trim()) return t("tasks.form.errors.title");
    if (type === "scheduled" && !planningLocked) {
      if (!date) return t("tasks.form.errors.deadline");
      if (!(Number(hours) > 0)) return t("tasks.form.errors.estimate");
      if (new Date(israelIso(date, time || "23:59")).getTime() <= Date.now()) return t("tasks.form.errors.past");
    }
    if (type === "recurring" && !editing && (!occTime || !(Number(occMinutes) > 0))) return t("tasks.form.errors.time");
    return "";
  };

  const buildPayload = (): TaskInput => {
    const base: TaskInput = { title: title.trim(), description: description.trim(), priority, category };
    if (type === "scheduled") base.work_style = workStyle;
    if (type === "scheduled" && !planningLocked) {
      base.deadline = israelIso(date, time || "23:59");
      base.estimated_minutes = Math.round(Number(hours) * 60);
    }
    if (editing) return base;
    base.task_type = type;
    if (type === "recurring") {
      const day = Number(startDate.slice(8, 10));
      base.recurrence_rule =
        freq === "daily" ? "FREQ=DAILY" : freq === "weekly" ? `FREQ=WEEKLY;BYDAY=${BYDAY[weekday]}` : `FREQ=MONTHLY;BYMONTHDAY=${day}`;
      base.recurrence_start = startDate;
      base.occurrence_time = occTime;
      base.occurrence_minutes = Math.round(Number(occMinutes));
    }
    return base;
  };

  const submit = async () => {
    const problem = validate();
    if (problem) return setError(problem);
    setSaving(true);
    setError("");
    try {
      const saved = editing ? await api.updateTask(task!.id, buildPayload()) : await api.createTask(buildPayload());
      onSaved(saved, !editing);
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const weekdays = t("weekdays", { returnObjects: true }) as string[];

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal/25 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-form-title"
        className="fade-in max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[2rem] bg-surface p-6 shadow-(--shadow-lift) sm:rounded-[2rem] sm:p-7"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="task-form-title" className="text-xl font-semibold text-ink">
            {t(editing ? "tasks.form.titleEdit" : "tasks.form.titleNew")}
          </h2>
          <button className="rounded-full p-2 text-ink-faint transition hover:bg-cream hover:text-ink" onClick={onClose} aria-label={t("tasks.cancel")}>
            <IconPlus size={20} className="rotate-45" />
          </button>
        </div>

        <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label={t("tasks.form.name")}>
            <input ref={titleRef} className="input" value={title} maxLength={200}
              placeholder={t("tasks.form.namePlaceholder")} onChange={(e) => setTitle(e.target.value)} />
          </Field>

          {!editing && (
            <div className="flex flex-col gap-1.5">
              <Segmented label={t("tasks.form.type")} value={type} onChange={setType}
                options={(["scheduled", "open", "recurring"] as TaskType[]).map((v) => ({ value: v, label: t(`tasks.${v}`) }))} />
              <span className="text-xs text-ink-faint">{t(`tasks.form.typeHints.${type}`)}</span>
            </div>
          )}

          {type === "scheduled" && (
            planningLocked ? (
              <p className="rounded-2xl bg-sand-soft p-3.5 text-sm leading-6 text-ink">{t("tasks.form.planningLocked")}</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Field label={t("tasks.form.deadlineDate")}>
                  <input type="date" className="input" value={date} min={todayIso()} onChange={(e) => setDate(e.target.value)} />
                </Field>
                <Field label={t("tasks.form.deadlineTime")}>
                  <input type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
                </Field>
                <Field label={t("tasks.form.estimate")}>
                  <input type="number" className="input" min={0.25} max={200} step={0.25} value={hours} onChange={(e) => setHours(e.target.value)} />
                </Field>
              </div>
            )
          )}

          {type === "recurring" && (
            editing ? (
              <p className="rounded-2xl bg-sand-soft p-3.5 text-sm text-ink">{t("tasks.form.recurrenceLocked")}</p>
            ) : (
              <div className="flex flex-col gap-3">
                <Segmented label={t("tasks.form.frequency")} value={freq} onChange={setFreq}
                  options={(["daily", "weekly", "monthly"] as Freq[]).map((v) => ({ value: v, label: t(`tasks.form.freq.${v}`) }))} />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {freq === "weekly" && (
                    <Field label={t("tasks.form.weekday")}>
                      <select className="input" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                        {weekdays.map((d, i) => <option key={i} value={i}>{d}</option>)}
                      </select>
                    </Field>
                  )}
                  {freq === "monthly" && (
                    <Field label={t("tasks.form.startDate")}>
                      <input type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                    </Field>
                  )}
                  <Field label={t("tasks.form.time")}>
                    <input type="time" className="input" value={occTime} onChange={(e) => setOccTime(e.target.value)} />
                  </Field>
                  <Field label={t("tasks.form.eventMinutes")}>
                    <input type="number" className="input" min={5} max={1440} step={5} value={occMinutes} onChange={(e) => setOccMinutes(e.target.value)} />
                  </Field>
                </div>
              </div>
            )
          )}

          <Segmented label={t("tasks.form.priority")} value={priority} onChange={setPriority}
            options={PRIORITIES.map((p) => ({ value: p, label: t(`tasks.priority.${p}`) }))} />

          <Segmented label={t("tasks.form.category")} value={category} onChange={setCategory}
            options={CATEGORIES.map((c) => ({ value: c, label: t(`tasks.category.${c}`) }))} />

          {type === "scheduled" && (
            <Segmented label={t("tasks.form.workStyle")} value={workStyle} onChange={setWorkStyle}
              options={[{ value: "assignment", label: t("tasks.styleAssignment") }, { value: "exam", label: t("tasks.styleExam") }]} />
          )}

          <Field label={t("tasks.form.description")}>
            <textarea className="input min-h-20 resize-y leading-6" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>

          {!editing && type !== "open" && <p className="text-xs leading-5 text-ink-faint">{t("tasks.form.noSchedule")}</p>}
          {error && <p className="rounded-2xl bg-danger-soft p-3 text-sm text-danger" role="alert">{error}</p>}

          <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
            <button type="button" className="btn-ghost" onClick={onClose}>{t("tasks.cancel")}</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? t("tasks.form.saving") : t(editing ? "tasks.form.save" : "tasks.form.create")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
