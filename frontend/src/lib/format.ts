// תצוגת תאריכים ושעות בשעון ישראל, בשפת הממשק.
import i18n from "../i18n";

const TZ = "Asia/Jerusalem";

function locale() {
  return i18n.language === "en" ? "en-GB" : "he-IL";
}

export function fmtTime(iso: string) {
  return new Intl.DateTimeFormat(locale(), { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(iso));
}

export function fmtDate(iso: string, withWeekday = true) {
  const d = iso.length === 10 ? new Date(iso + "T12:00:00") : new Date(iso);
  return new Intl.DateTimeFormat(locale(), {
    weekday: withWeekday ? "long" : undefined,
    day: "numeric",
    month: "long",
    timeZone: TZ,
  }).format(d);
}

export function fmtShortDay(isoDate: string) {
  return new Intl.DateTimeFormat(locale(), { weekday: "short", day: "numeric", timeZone: TZ }).format(
    new Date(isoDate + "T12:00:00"),
  );
}

export function fmtHours(minutes: number) {
  const h = minutes / 60;
  if (h === 1) return i18n.t("common.hour");
  const value = Number.isInteger(h) ? String(h) : h.toFixed(1);
  return i18n.t("common.hours", { value });
}

export function tList(key: string): string[] {
  return i18n.t(key, { returnObjects: true }) as unknown as string[];
}

export function daysUntil(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  return Math.ceil(ms / 86_400_000);
}

export function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function addDays(isoDate: string, n: number) {
  const d = new Date(isoDate + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// צבע קבוע לכל משימה, כדי שתזוהה בכל המסכים
// גוונים שמתאימים לפלטת My Tasks (טורקיז, זהב, מרווה ועוד), רכים ולא ניאון
const PALETTE = ["#398f89", "#d2b27a", "#66bdb4", "#8fb39a", "#c98f7e", "#7d9bb5", "#a99a7a", "#4f8f9e"];
export function taskColor(taskId: number) {
  return PALETTE[taskId % PALETTE.length];
}

export function fmtShortDayOf(isoDateTime: string) {
  return new Intl.DateTimeFormat(locale(), { weekday: "short", day: "numeric", timeZone: TZ }).format(new Date(isoDateTime));
}

/** תאריך ושעה בשעון ישראל ("2026-12-10", "18:00") → ISO עם ההפרש הנכון מ-UTC (כולל שעון קיץ). */
export function israelIso(date: string, time = "23:59") {
  const guess = new Date(`${date}T${time}:00Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(guess).map((p) => [p.type, p.value]),
  );
  const asLocal = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  const offset = Math.round((asLocal - guess.getTime()) / 60000);
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  return `${date}T${time}:00${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

/** ISO → { date, time } בשעון ישראל, לטפסים. */
export function israelParts(iso: string) {
  const d = new Date(iso);
  return {
    date: new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d),
    time: new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d),
  };
}
