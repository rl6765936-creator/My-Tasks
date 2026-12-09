// מסך הבית – "היום שלי".
// עונה מיד על שלוש שאלות: מה יש לי היום, מה הכי חשוב עכשיו, ואיך אני מתקדמת.
// כל מה שמוצג כאן מחושב מהנתונים האמיתיים בשרת. פעולות "חכמות" נשלחות לעוזר (האגנט האמיתי)
// כטיוטה בצ'אט, והמשתמשת שולחת אותן בעצמה.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Navigate } from "../App";
import officeScene from "../assets/robot/robot-office.webp";
import { RobotAvatar } from "../components/Robot";
import { IconArrow, IconCheck, IconClock, IconFlag, IconPlus, IconStar } from "../components/icons";
import { Card, Chip, ErrorBox, ProgressRing, SourceTag, Spinner } from "../components/ui";
import { api, type Dashboard, type SessionItem, type TaskView } from "../lib/api";
import { daysUntil, fmtDate, fmtHours, fmtShortDayOf, fmtTime, taskColor } from "../lib/format";
import { useLoad } from "../lib/useLoad";

type Focus =
  | { kind: "now" | "next"; session: SessionItem }
  | { kind: "deadline"; task: TaskView }
  | null;

function greetingKey(now = new Date()) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jerusalem" }).format(now));
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "noon";
  if (h >= 17 && h < 22) return "evening";
  return "night";
}

const isDone = (s: SessionItem) => s.status === "done" || s.status === "partial";

function pickFocus(data: Dashboard): Focus {
  const now = Date.now();
  const current = data.today_sessions.find(
    (s) => s.status === "planned" && new Date(s.start).getTime() <= now && now < new Date(s.end).getTime(),
  );
  if (current) return { kind: "now", session: current };
  const next = data.today_sessions
    .filter((s) => s.status === "planned" && new Date(s.start).getTime() > now)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  if (next) return { kind: "next", session: next };
  if (data.upcoming_deadlines[0]) return { kind: "deadline", task: data.upcoming_deadlines[0] };
  return null;
}

function relDay(t: (k: string, o?: Record<string, unknown>) => string, iso: string) {
  const n = daysUntil(iso);
  return n <= 0 ? t("common.today") : n === 1 ? t("common.tomorrow") : t("common.inDays", { count: n });
}

export default function DashboardPage({ navigate }: { navigate: Navigate }) {
  const { t, i18n } = useTranslation();
  const { data, error, loading, reload } = useLoad(
    () => Promise.all([api.dashboard(), api.me().catch(() => null)]),
    [i18n.language],
  );
  const [quick, setQuick] = useState("");

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return null;
  const [dash, me] = data;

  const sessions = [...dash.today_sessions].sort((a, b) => a.start.localeCompare(b.start));
  const relevant = sessions.filter((s) => s.status !== "cancelled");
  const done = relevant.filter(isDone).length;
  const remaining = relevant.filter((s) => s.status === "planned").length;
  const total = relevant.length;
  const ratio = total ? done / total : 0;
  const focus = pickFocus(dash);
  const nearest = dash.upcoming_deadlines[0];
  const name = me?.name?.trim();

  const summary =
    total === 0 ? t("dashboard.summaryNone")
      : remaining === 0 ? t("dashboard.summaryAllDone")
        : t("dashboard.summarySome", { total, done });

  type Suggestion = { key: string; text: string; draft?: string; button?: string; tone: "gold" | "mint" };
  const when = (s: { start: string; end: string }) => `${fmtShortDayOf(s.start)} ${fmtTime(s.start)}–${fmtTime(s.end)}`;
  const suggestions: Suggestion[] = [
    ...dash.unreported_sessions.map((s) => ({
      key: `u${s.id}`, tone: "gold" as const,
      text: t("dashboard.unreported", { title: s.task_title, when: when(s) }),
      draft: t("dashboard.reportDraft", { task: s.task_title, when: when(s) }),
      button: t("dashboard.reportInChat"),
    })),
    ...dash.needs_scheduling.map((v) => ({
      key: `s${v.id}`, tone: "mint" as const,
      text: t("dashboard.needsScheduling", { title: v.title }),
      draft: t("dashboard.scheduleDraft", { task: v.title }),
      button: t("dashboard.scheduleInChat"),
    })),
    ...dash.idle_open_tasks.map((v) => ({ key: `o${v.id}`, tone: "mint" as const, text: t("dashboard.idleOpen", { title: v.title }) })),
    ...dash.overloaded_days.map((d) => ({ key: `d${d}`, tone: "gold" as const, text: t("dashboard.overloaded", { day: fmtDate(d) }) })),
  ].slice(0, 4);

  const submitQuick = () => {
    const text = quick.trim();
    if (!text) return;
    navigate("chat", t("dashboard.quickDraft", { text }));
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ---------- פתיחה: ברכה, תאריך, והרובוט במשרד ---------- */}
      <section className="fade-in relative overflow-hidden rounded-[2rem] bg-[#f4eae0] shadow-(--shadow-soft) ring-1 ring-line/60">
        {/* תמונת הסצנה: בטלפון כבאנר עליון, במסך רחב ממלאת את צד הכרטיס ונמסה לתוך הטקסט */}
        <div className="relative h-44 sm:h-56 lg:absolute lg:inset-y-0 lg:end-0 lg:h-auto lg:w-[52%]">
          <img src={officeScene} alt="" className="h-full w-full object-cover object-[58%_38%]" draggable={false} />
          <div className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-[#f4eae0] to-transparent lg:hidden" />
          <div className="absolute inset-y-0 start-0 hidden w-48 bg-linear-to-l from-[#f4eae0] to-transparent ltr:bg-linear-to-r lg:block" />
        </div>
        <div className="relative flex lg:min-h-80">
          <div className="relative z-10 min-w-0 flex-1 p-6 md:p-8 lg:max-w-[50%]">
            <p className="text-sm text-ink-soft">
              {fmtDate(dash.today)} · {dash.hebrew_date_tonight ? t("dashboard.tonight", { date: dash.hebrew_date_tonight }) : dash.hebrew_date}
            </p>
            <h1 className="mt-1 flex items-center gap-3 text-3xl font-semibold tracking-tight text-ink md:text-4xl">
              {t(`dashboard.greeting.${greetingKey()}`)}{name ? `, ${name}` : ""}
            </h1>
            <div className="mt-5 max-w-xl rounded-2xl rounded-ss-md bg-surface px-4 py-3 text-[0.95rem] leading-7 text-ink shadow-(--shadow-soft) ring-1 ring-line/60">
              {summary}
              {nearest && (
                <span className="text-ink-soft"> {t("dashboard.summaryDeadline", { title: nearest.title, when: relDay(t, nearest.deadline!) })}</span>
              )}
              <div className="mt-2"><SourceTag kind="computed" /></div>
            </div>
            <button className="btn-primary mt-5" onClick={() => navigate("chat", t("dashboard.planDraft"))}>
              {t("dashboard.planWithAssistant")}
              <IconArrow size={16} className="ltr:rotate-180" />
            </button>
          </div>
        </div>
      </section>

      {/* ---------- התקדמות · הכי חשוב עכשיו · משימה חדשה ---------- */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title={t("dashboard.progressTitle")} icon={<IconCheck size={18} />}>
          <div className="flex items-center gap-5">
            <ProgressRing value={ratio}>
              <span className="text-3xl font-semibold text-ink">{Math.round(ratio * 100)}%</span>
              <span className="text-[0.7rem] text-ink-faint">{t("dashboard.ofToday")}</span>
            </ProgressRing>
            <dl className="flex flex-col gap-3">
              <div>
                <dt className="text-xs text-ink-soft">{t("dashboard.completed")}</dt>
                <dd className="text-2xl font-semibold text-teal">{done}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">{t("dashboard.remaining")}</dt>
                <dd className="text-2xl font-semibold text-ink">{remaining}</dd>
              </div>
            </dl>
          </div>
          <p className="mt-4 text-xs text-ink-faint">{t("dashboard.activeTasks", { count: dash.counts.active })}</p>
        </Card>

        <Card title={t("dashboard.focusTitle")} icon={<IconStar size={18} />} className="relative overflow-hidden">
          <span className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-linear-to-l from-sand via-sand/60 to-transparent" />
          {focus ? (
            <div className="flex h-full flex-col">
              <span className="self-start"><Chip tone={focus.kind === "deadline" ? "gold" : "brand"}>
                {focus.kind === "now" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal" />}
                {t(focus.kind === "now" ? "dashboard.focusNow" : focus.kind === "next" ? "dashboard.focusNext" : "dashboard.focusDeadline")}
              </Chip></span>
              <div className="mt-3 text-lg font-semibold leading-snug text-ink">
                {focus.kind === "deadline" ? focus.task.title : focus.session.task_title}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                {focus.kind === "deadline" ? (
                  <>
                    <IconFlag size={15} />
                    {fmtDate(focus.task.deadline!)} · {relDay(t, focus.task.deadline!)}
                    {focus.task.remaining_minutes ? ` · ${fmtHours(focus.task.remaining_minutes)}` : ""}
                  </>
                ) : (
                  <>
                    <IconClock size={15} />
                    <span dir="ltr">{fmtTime(focus.session.start)}–{fmtTime(focus.session.end)}</span>
                  </>
                )}
              </div>
              <button
                className="btn-soft mt-4 self-start !py-2"
                onClick={() => navigate("chat", t("dashboard.focusDraft", {
                  task: focus.kind === "deadline" ? focus.task.title : focus.session.task_title,
                }))}
              >
                {t("dashboard.openInAssistant")}
              </button>
            </div>
          ) : (
            <p className="text-sm leading-6 text-ink-soft">{t("dashboard.focusNone")}</p>
          )}
        </Card>

        <Card title={t("dashboard.quickTitle")} icon={<IconPlus size={18} />}>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => { e.preventDefault(); submitQuick(); }}
          >
            <textarea
              className="input min-h-20 resize-none leading-6"
              placeholder={t("dashboard.quickPlaceholder")}
              value={quick}
              onChange={(e) => setQuick(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitQuick(); } }}
            />
            <div className="flex items-center gap-3">
              <button type="submit" className="btn-primary !py-2" disabled={!quick.trim()}>
                <IconPlus size={16} />
                {t("dashboard.quickButton")}
              </button>
            </div>
            <p className="text-[0.72rem] leading-5 text-ink-faint">{t("dashboard.quickHint")}</p>
          </form>
        </Card>
      </div>

      {/* ---------- לו"ז היום · שווה לשים לב ---------- */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title={t("dashboard.schedule")} icon={<IconClock size={18} />} className="lg:col-span-3">
          {sessions.length === 0 ? (
            <div className="flex items-center gap-4 rounded-2xl bg-cream p-4">
              <RobotAvatar size={48} />
              <p className="text-sm text-ink-soft">{t("dashboard.noSessions")}</p>
            </div>
          ) : (
            <ol className="relative flex flex-col gap-2.5 ps-5">
              <span className="absolute inset-y-2 start-[0.4rem] w-px bg-line" aria-hidden />
              {sessions.map((s) => {
                const isNow = focus?.kind === "now" && focus.session.id === s.id;
                const finished = isDone(s);
                return (
                  <li key={s.id} className="relative">
                    <span
                      className={`absolute -start-[1.05rem] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full ring-4 ring-surface ${
                        finished ? "bg-teal" : isNow ? "bg-turquoise animate-pulse" : "bg-sand"
                      }`}
                    />
                    <div
                      className={`flex items-center gap-3 rounded-2xl p-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-(--shadow-soft) ${
                        isNow ? "bg-turquoise-soft ring-1 ring-turquoise/40" : "bg-cream/70"
                      }`}
                    >
                      <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: taskColor(s.task_id) }} />
                      <div className="min-w-0 flex-1">
                        <div className={`truncate font-medium ${finished ? "text-ink-soft line-through decoration-ink-faint/50" : "text-ink"}`}>
                          {s.task_title}
                        </div>
                        <div className="text-xs text-ink-soft" dir="ltr">{fmtTime(s.start)}–{fmtTime(s.end)}</div>
                      </div>
                      {isNow && <Chip tone="brand">{t("dashboard.nowBadge")}</Chip>}
                      {s.status === "done" && <Chip tone="emerald"><IconCheck size={12} />{t("dashboard.statusDone")}</Chip>}
                      {s.status === "partial" && <Chip tone="gold">{t("dashboard.statusPartial")}</Chip>}
                      {s.status === "missed" && <Chip tone="rose">{t("dashboard.statusMissed")}</Chip>}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>

        <Card
          title={t("dashboard.suggestions")}
          icon={<RobotAvatar size={26} ring={false} />}
          className="lg:col-span-2"
          action={<SourceTag kind="computed" />}
        >
          {suggestions.length === 0 ? (
            <p className="rounded-2xl bg-success-soft p-4 text-sm text-success">{t("dashboard.allGood")}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {suggestions.map((a) => (
                <li
                  key={a.key}
                  className={`rounded-2xl p-3.5 text-sm leading-6 ${a.tone === "gold" ? "bg-sand-soft text-ink" : "bg-mint-soft text-ink"}`}
                >
                  <p>{a.text}</p>
                  {a.draft && (
                    <button className="mt-2 text-xs font-medium text-teal underline-offset-4 hover:underline" onClick={() => navigate("chat", a.draft!)}>
                      {a.button} ←
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
