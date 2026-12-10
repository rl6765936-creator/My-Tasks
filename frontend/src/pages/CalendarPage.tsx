import heLocale from "@fullcalendar/core/locales/he";
import type { DateSelectArg, DatesSetArg, DayHeaderContentArg, EventChangeArg, EventClickArg, EventInput } from "@fullcalendar/core";
import interactionPlugin from "@fullcalendar/interaction";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { RobotAvatar } from "../components/Robot";
import { Card, ErrorBox } from "../components/ui";
import { ApiError, api, type CalendarData, type SessionEdit, type TaskView } from "../lib/api";
import { addDays, israelIso, israelParts, taskColor } from "../lib/format";

export default function CalendarPage() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState<CalendarData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const he = i18n.language === "he";
  const [tasks, setTasks] = useState<TaskView[]>([]);
  const [dialog, setDialog] = useState<{ id?: number; task_id: number; date: string; from: string; to: string } | null>(null);
  const [toast, setToast] = useState<string>("");
  const range = useRef<{ start: string; end: string } | null>(null);

  useEffect(() => { api.tasks().then(setTasks).catch(() => undefined); }, []);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(""), 6000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const refresh = () => {
    if (range.current) api.calendar(range.current.start, range.current.end).then(setData).catch(setError);
    api.tasks().then(setTasks).catch(() => undefined);
  };

  const report = (res: SessionEdit, okText: string) => {
    const w = res.warnings.map((x) => (x.kind === "fixed_hours" ? t("calendar.warnFixed") : t("calendar.warnSession", { title: x.task_title ?? "" })));
    setToast([okText, ...Array.from(new Set(w))].join(" "));
  };
  const fail = (e: unknown) =>
    setToast(e instanceof ApiError && e.message.includes("Shabbat") ? t("calendar.restRefused") : e instanceof Error ? e.message : String(e));

  // גרירה ושינוי משך: נשמר מיד. אם השרת סירב (שבת/חג), המפגש חוזר למקומו.
  const onChange = (arg: EventChangeArg) => {
    const ev = arg.event;
    if (!ev.start || !ev.end) return arg.revert();
    api.moveSession(Number(ev.id), { start: ev.start.toISOString(), end: ev.end.toISOString() })
      .then((res) => { report(res, t("calendar.saved")); refresh(); })
      .catch((e) => { arg.revert(); fail(e); });
  };
  const onSelect = (arg: DateSelectArg) => {
    const a = israelParts(arg.startStr), b = israelParts(arg.endStr);
    setDialog({ task_id: tasks[0]?.id ?? 0, date: a.date, from: a.time, to: b.time });
  };
  const onClick = (arg: EventClickArg) => {
    if (arg.event.display === "background" || !arg.event.id || !arg.event.start || !arg.event.end) return;
    if (!arg.event.startEditable) return;
    const a = israelParts(arg.event.start.toISOString()), b = israelParts(arg.event.end.toISOString());
    setDialog({ id: Number(arg.event.id), task_id: Number(arg.event.extendedProps.task_id), date: a.date, from: a.time, to: b.time });
  };
  const saveDialog = () => {
    if (!dialog) return;
    const body = { start: israelIso(dialog.date, dialog.from), end: israelIso(dialog.date, dialog.to) };
    const req = dialog.id ? api.moveSession(dialog.id, body) : api.addSession({ task_id: dialog.task_id, ...body });
    req.then((res) => { setDialog(null); report(res, t("calendar.saved")); refresh(); }).catch(fail);
  };
  const deleteDialog = () => {
    if (!dialog?.id) return;
    api.deleteSession(dialog.id).then(() => { setDialog(null); setToast(t("calendar.deleted")); refresh(); }).catch(fail);
  };

  // FullCalendar קורא ל-datesSet גם כשהאפשרויות שלו מתעדכנות, ולא רק כשהטווח משתנה.
  // בלי הבדיקה הזו כל טעינה גרמה לרינדור, שגרם ל-datesSet ולטעינה נוספת, בלולאה.
  const lastRange = useRef("");
  const onDates = useCallback((arg: DatesSetArg) => {
    const start = arg.startStr.slice(0, 10);
    const end = addDays(arg.endStr.slice(0, 10), -1);
    range.current = { start, end };
    if (lastRange.current === `${start}/${end}`) return;
    lastRange.current = `${start}/${end}`;
    setError(null);
    api.calendar(start, end).then(setData).catch(setError);
  }, []);

  const events: EventInput[] = [];
  if (data) {
    for (const b of data.blocks) {
      events.push({
        start: b.start,
        end: b.end,
        title: b.label,
        display: "background",
        classNames: [b.kind === "rest" ? "block-rest" : b.kind === "event" ? "block-event" : "block-busy"],
      });
    }
    for (const s of data.sessions) {
      const color = taskColor(s.task_id);
      events.push({
        id: String(s.id),
        start: s.start,
        end: s.end,
        title: s.task_title,
        backgroundColor: s.status === "planned" ? color : "#b9bfbd",
        borderColor: color,
        editable: s.status === "planned",
        extendedProps: { task_id: s.task_id },
      });
    }
  }
  const headerToolbar = useMemo(() => ({ start: "prev,next today", center: "title", end: "timeGridWeek,timeGridDay" }), []);
  const buttonText = useMemo(
    () => ({ today: t("calendar.today"), week: t("calendar.week"), day: t("calendar.day") }),
    [t],
  );
  const dayInfo = new Map(data?.days.map((d) => [d.date, d]) ?? []);

  const renderHeader = (arg: DayHeaderContentArg) => {
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(arg.date);
    const info = dayInfo.get(iso);
    return (
      <div className="flex flex-col items-center py-1 leading-tight">
        <span className="font-semibold">{arg.text}</span>
        {info && <span className="text-[0.68rem] font-normal text-ink-faint">{info.hebrew_date}</span>}
        {info?.holiday && <span className="text-[0.68rem] font-medium text-teal">{info.holiday}</span>}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="fade-in">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{t("nav.calendar")}</h1>
        <p className="mt-1 text-ink-soft">{t("calendar.subtitle")}</p>
      </header>
      {error ? <ErrorBox error={error} /> : null}
      <Card>
        <p className="mb-3 rounded-2xl bg-mint-soft px-4 py-2.5 text-sm text-ink">{t("calendar.editHint")}</p>
        <div className="mb-4 flex flex-wrap gap-4 text-xs text-ink-soft">
          <Legend className="bg-teal" label={t("calendar.legendSession")} />
          <Legend className="bg-sand-soft ring-1 ring-sand" label={t("calendar.legendRest")} />
          <Legend className="bg-cream-deep" label={t("calendar.legendBusy")} />
          <Legend className="bg-warning-soft ring-1 ring-sand" label={t("calendar.legendEvent")} />
        </div>
        <FullCalendar
          key={i18n.language}
          plugins={[timeGridPlugin, interactionPlugin]}
          editable
          selectable
          selectMirror
          eventDurationEditable
          snapDuration="00:15:00"
          eventChange={onChange}
          select={onSelect}
          eventClick={onClick}
          initialView="timeGridWeek"
          locales={[heLocale]}
          locale={he ? "he" : "en"}
          direction={he ? "rtl" : "ltr"}
          firstDay={0}
          headerToolbar={headerToolbar}
          buttonText={buttonText}
          slotMinTime="07:00:00"
          slotMaxTime="23:30:00"
          allDaySlot={false}
          nowIndicator
          height="auto"
          expandRows
          events={events}
          datesSet={onDates}
          dayHeaderContent={renderHeader}
          eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
          slotLabelFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
        />
      </Card>
      {dialog && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal/25 backdrop-blur-[2px] sm:items-center" onMouseDown={() => setDialog(null)}>
          <div role="dialog" aria-modal="true" className="fade-in w-full max-w-md rounded-t-[2rem] bg-surface p-6 shadow-(--shadow-lift) sm:rounded-[2rem]" onMouseDown={(e) => e.stopPropagation()}>
            <h2 className="mb-4 text-lg font-semibold text-ink">{t(dialog.id ? "calendar.editSession" : "calendar.newSession")}</h2>
            {!dialog.id && tasks.length === 0 ? (
              <p className="text-sm text-ink-soft">{t("calendar.noTasks")}</p>
            ) : (
              <div className="flex flex-col gap-3">
                {!dialog.id && (
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
                    {t("calendar.task")}
                    <select className="input" value={dialog.task_id} onChange={(e) => setDialog({ ...dialog, task_id: Number(e.target.value) })}>
                      {tasks.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
                    </select>
                  </label>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">{t("calendar.date")}
                    <input type="date" className="input" value={dialog.date} onChange={(e) => setDialog({ ...dialog, date: e.target.value })} />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">{t("calendar.from")}
                    <input type="time" className="input" value={dialog.from} onChange={(e) => setDialog({ ...dialog, from: e.target.value })} />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">{t("calendar.to")}
                    <input type="time" className="input" value={dialog.to} onChange={(e) => setDialog({ ...dialog, to: e.target.value })} />
                  </label>
                </div>
                <p className="text-xs text-ink-faint">{t("calendar.lockedNote")}</p>
              </div>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              {dialog.id && <button className="btn-danger" onClick={deleteDialog}>{t("calendar.del")}</button>}
              <span className="flex-1" />
              <button className="btn-ghost" onClick={() => setDialog(null)}>{t("calendar.cancel")}</button>
              {(dialog.id || tasks.length > 0) && <button className="btn-primary" onClick={saveDialog}>{t("calendar.save")}</button>}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fade-in fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-charcoal px-4 py-3 text-sm text-white shadow-(--shadow-lift) md:bottom-8" role="status">
          <RobotAvatar size={30} ring={false} />
          <span className="leading-6">{toast}</span>
        </div>
      )}
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-3 w-3 rounded-full ${className}`} />
      {label}
    </span>
  );
}
