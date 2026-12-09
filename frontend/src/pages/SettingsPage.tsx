import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { RobotAvatar } from "../components/Robot";
import { IconCalendar, IconCheck, IconClock, IconPlus, IconSettings, IconStar } from "../components/icons";
import { Card, ErrorBox, Spinner } from "../components/ui";
import { applyLanguage } from "../i18n";
import { api, ApiError, type Me } from "../lib/api";
import { fmtDate, tList, todayIso } from "../lib/format";

const KINDS = ["class", "work", "commitment", "active_hours", "preferred_study"];

export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const [quitMsg, setQuitMsg] = useState("");
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [name, setName] = useState("");
  const [oneTime, setOneTime] = useState({ day: todayIso(), kind: "blocked" as "blocked" | "extra_available", wholeDay: false, start_time: "16:00", end_time: "18:00", label: "" });
  const [prefs, setPrefs] = useState({ min_session_minutes: 60, max_session_minutes: 120, daily_max_minutes: 360 });
  const [rule, setRule] = useState({ weekday: 0, start_time: "09:00", end_time: "14:00", kind: "class", label: "" });

  const load = () =>
    api
      .me()
      .then((m) => {
        setMe(m);
        setName(m.name ?? "");
        setPrefs({
          min_session_minutes: m.preferences.min_session_minutes,
          max_session_minutes: m.preferences.max_session_minutes,
          daily_max_minutes: m.preferences.daily_max_minutes,
        });
      })
      .catch(setError);

  useEffect(() => {
    load();
  }, []);

  if (error && !me) return <ErrorBox error={error} onRetry={load} />;
  if (!me) return <Spinner />;

  const update = async (data: Parameters<typeof api.updateSettings>[0]) => {
    setError(null);
    try {
      setMe(await api.updateSettings(data));
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(e);
    }
  };

  const setLanguage = async (lng: "he" | "en") => {
    applyLanguage(lng);
    await update({ ui_language: lng });
  };

  const weekdays = tList("weekdays");

  const quit = async () => {
    setConfirmQuit(false);
    try {
      await api.shutdown();
      setQuitMsg(t("settings.stopped"));
    } catch (e) {
      if (e instanceof ApiError && e.code === "not_supported") setQuitMsg(t("settings.quitManual"));
      else setError(e);
    }
  };

  if (quitMsg && quitMsg === t("settings.stopped")) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-center">
        <RobotAvatar size={80} />
        <p className="text-lg text-ink-soft">{quitMsg}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="fade-in flex items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{t("settings.title")}</h1>
        {saved && <span className="fade-in flex items-center gap-1 rounded-full bg-success-soft px-3 py-1 text-sm text-success"><IconCheck size={14} /> {t("settings.saved")}</span>}
      </header>
      {error ? <ErrorBox error={error} /> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t("settings.profile")} icon={<IconStar size={18} />}>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); update({ name }); }}>
            <input className="input" value={name} maxLength={80} placeholder={t("settings.namePlaceholder")} onChange={(e) => setName(e.target.value)} />
            <button className="btn-primary shrink-0">{t("settings.save")}</button>
          </form>
          <p className="mt-2 text-xs text-ink-faint">{t("settings.nameHint")}</p>
        </Card>

        <Card title={t("settings.language")} icon={<IconSettings size={18} />}>
          <div className="flex gap-2">
            {(["he", "en"] as const).map((lng) => (
              <button key={lng} className={i18n.language === lng ? "btn-primary" : "btn-ghost"} onClick={() => setLanguage(lng)}>
                {lng === "he" ? "עברית" : "English"}
              </button>
            ))}
          </div>
        </Card>

        <Card title={t("settings.rest")} icon={<IconCalendar size={18} />}>
          <label className="mb-1 block text-sm text-ink-soft">{t("settings.city")}</label>
          <select className="input" value={me.city ?? ""} onChange={(e) => update({ city_key: e.target.value })}>
            {me.cities.map((c) => (
              <option key={c.key} value={c.key}>
                {i18n.language === "he" ? c.name_he : c.name_en}
              </option>
            ))}
          </select>
          <p className="mt-3 text-sm text-ink-soft">
            {t("settings.restInfo", {
              hours: me.preferences.shabbat_buffer_minutes / 60,
              cholHamoed: me.preferences.block_chol_hamoed ? t("settings.blocked") : t("settings.notBlocked"),
            })}
          </p>
        </Card>

        <Card title={t("settings.sessions")} icon={<IconClock size={18} />}>
          <div className="grid grid-cols-3 gap-3">
            {([
              ["min_session_minutes", "settings.minSession"],
              ["max_session_minutes", "settings.maxSession"],
              ["daily_max_minutes", "settings.dailyMax"],
            ] as const).map(([key, label]) => (
              <label key={key} className="text-xs text-ink-soft">
                {t(label)}
                <input
                  type="number"
                  className="input mt-1"
                  value={prefs[key]}
                  min={15}
                  step={15}
                  onChange={(e) => setPrefs({ ...prefs, [key]: Number(e.target.value) })}
                />
              </label>
            ))}
          </div>
          <button className="btn-primary mt-4" onClick={() => update(prefs)}>
            {t("settings.save")}
          </button>
        </Card>

        <Card title={t("settings.rules")} icon={<IconPlus size={18} />}>
          <ul className="mb-4 flex flex-col gap-2">
            {me.rules.map((r) => (
              <li key={r.id} className="flex items-center justify-between rounded-2xl bg-cream px-4 py-2.5 text-sm">
                <span>
                  {weekdays[r.weekday]} ·{" "}
                  <span dir="ltr">
                    {r.start_time}–{r.end_time}
                  </span>{" "}
                  · {t(`settings.kinds.${r.kind}`)}
                  {r.label ? ` · ${r.label}` : ""}
                </span>
                <button className="rounded-full p-1 text-ink-faint hover:bg-danger-soft hover:text-danger" aria-label="delete" onClick={() => api.deleteRule(r.id).then(load).catch(setError)}>
                  <IconPlus size={16} className="rotate-45" />
                </button>
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-2">
            <select className="input" value={rule.weekday} onChange={(e) => setRule({ ...rule, weekday: Number(e.target.value) })}>
              {weekdays.map((w, i) => (
                <option key={i} value={i}>
                  {w}
                </option>
              ))}
            </select>
            <input type="time" className="input" value={rule.start_time} onChange={(e) => setRule({ ...rule, start_time: e.target.value })} />
            <input type="time" className="input" value={rule.end_time} onChange={(e) => setRule({ ...rule, end_time: e.target.value })} />
            <select className="input" value={rule.kind} onChange={(e) => setRule({ ...rule, kind: e.target.value })}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`settings.kinds.${k}`)}
                </option>
              ))}
            </select>
            <button
              className="btn-primary col-span-2"
              onClick={() =>
                api
                  .addRule(rule)
                  .then(load)
                  .catch(setError)
              }
            >
              {t("settings.addRule")}
            </button>
          </div>
          <p className="mt-3 text-xs text-ink-soft">{t("settings.replanHint")}</p>
        </Card>

        <Card title={t("settings.oneTime")} icon={<IconCalendar size={18} />}>
          {me.exceptions.length === 0 ? (
            <p className="mb-4 text-sm text-ink-faint">{t("settings.oneTimeEmpty")}</p>
          ) : (
            <ul className="mb-4 flex flex-col gap-2">
              {me.exceptions.map((ex) => (
                <li key={ex.id} className={`flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-sm ${ex.kind === "blocked" ? "bg-sand-soft" : "bg-mint-soft"}`}>
                  <span>
                    {fmtDate(ex.day)} ·{" "}
                    {ex.start_time ? <span dir="ltr">{ex.start_time}–{ex.end_time}</span> : t("settings.wholeDay")} ·{" "}
                    {ex.kind === "blocked" ? t("settings.oneTimeBlocked") : t("settings.oneTimeFree")}
                    {ex.label ? ` · ${ex.label}` : ""}
                  </span>
                  <button className="rounded-full p-1 text-ink-faint hover:bg-danger-soft hover:text-danger" aria-label={t("tasks.delete")} title={t("tasks.delete")}
                    onClick={() => api.deleteException(ex.id).then(load).catch(setError)}>
                    <IconPlus size={16} className="rotate-45" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="grid grid-cols-2 gap-2">
            <input type="date" className="input" value={oneTime.day} min={todayIso()} onChange={(e) => setOneTime({ ...oneTime, day: e.target.value })} />
            <select className="input" value={oneTime.kind} onChange={(e) => setOneTime({ ...oneTime, kind: e.target.value as "blocked" | "extra_available" })}>
              <option value="blocked">{t("settings.oneTimeBlocked")}</option>
              <option value="extra_available">{t("settings.oneTimeFree")}</option>
            </select>
            {!oneTime.wholeDay && (
              <>
                <input type="time" className="input" value={oneTime.start_time} onChange={(e) => setOneTime({ ...oneTime, start_time: e.target.value })} />
                <input type="time" className="input" value={oneTime.end_time} onChange={(e) => setOneTime({ ...oneTime, end_time: e.target.value })} />
              </>
            )}
            <input className="input" placeholder={t("settings.oneTimeLabel")} maxLength={120} value={oneTime.label} onChange={(e) => setOneTime({ ...oneTime, label: e.target.value })} />
            <label className="flex items-center gap-2 px-1 text-sm text-ink-soft">
              <input type="checkbox" className="accent-teal" checked={oneTime.wholeDay} onChange={(e) => setOneTime({ ...oneTime, wholeDay: e.target.checked })} />
              {t("settings.wholeDay")}
            </label>
            <button
              className="btn-primary col-span-2"
              onClick={() =>
                api
                  .addException({
                    day: oneTime.day, kind: oneTime.kind, label: oneTime.label.trim(),
                    start_time: oneTime.wholeDay ? null : oneTime.start_time,
                    end_time: oneTime.wholeDay ? null : oneTime.end_time,
                  })
                  .then(() => { setOneTime({ ...oneTime, label: "" }); load(); })
                  .catch(setError)
              }
            >
              {t("settings.addRule")}
            </button>
          </div>
          <p className="mt-3 text-xs text-ink-faint">{t("settings.oneTimeHint")} {t("settings.replanHint")}</p>
        </Card>

        <Card title={t("settings.quit")}>
          <p className="mb-3 text-sm text-ink-soft">{t("settings.quitInfo")}</p>
          {confirmQuit ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-ink-soft">{t("settings.quitConfirm")}</span>
              <button className="btn-ghost !py-1.5" onClick={() => setConfirmQuit(false)}>{t("tasks.cancel")}</button>
              <button className="btn !bg-danger !py-1.5 text-white" onClick={quit}>{t("settings.quit")}</button>
            </div>
          ) : (
            <button className="btn-danger" onClick={() => setConfirmQuit(true)}>
              {t("settings.quit")}
            </button>
          )}
          {quitMsg && <p className="mt-3 text-sm text-warning">{quitMsg}</p>}
        </Card>
      </div>
    </div>
  );
}
