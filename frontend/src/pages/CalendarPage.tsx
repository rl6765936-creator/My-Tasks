import heLocale from "@fullcalendar/core/locales/he";
import type { DatesSetArg, DayHeaderContentArg, EventInput } from "@fullcalendar/core";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, ErrorBox } from "../components/ui";
import { api, type CalendarData } from "../lib/api";
import { addDays, taskColor } from "../lib/format";

export default function CalendarPage() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState<CalendarData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const he = i18n.language === "he";

  // FullCalendar קורא ל-datesSet גם כשהאפשרויות שלו מתעדכנות, ולא רק כשהטווח משתנה.
  // בלי הבדיקה הזו כל טעינה גרמה לרינדור, שגרם ל-datesSet ולטעינה נוספת, בלולאה.
  const lastRange = useRef("");
  const onDates = useCallback((arg: DatesSetArg) => {
    const start = arg.startStr.slice(0, 10);
    const end = addDays(arg.endStr.slice(0, 10), -1);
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
        <div className="mb-4 flex flex-wrap gap-4 text-xs text-ink-soft">
          <Legend className="bg-teal" label={t("calendar.legendSession")} />
          <Legend className="bg-sand-soft ring-1 ring-sand" label={t("calendar.legendRest")} />
          <Legend className="bg-cream-deep" label={t("calendar.legendBusy")} />
          <Legend className="bg-warning-soft ring-1 ring-sand" label={t("calendar.legendEvent")} />
        </div>
        <FullCalendar
          key={i18n.language}
          plugins={[timeGridPlugin]}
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
