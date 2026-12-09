import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RobotSays } from "../components/Robot";
import { IconCheck, IconClock, IconInsights, IconStar, IconTasks } from "../components/icons";
import { Card, ErrorBox, SourceTag, Spinner, Stat } from "../components/ui";
import { api } from "../lib/api";
import { fmtHours, fmtShortDay } from "../lib/format";
import { useLoad } from "../lib/useLoad";

export default function ProgressPage() {
  const { t, i18n } = useTranslation();
  const [days, setDays] = useState(14);
  const { data, error, loading, reload } = useLoad(() => api.progress(days), [days, i18n.language]);
  const he = i18n.language === "he";

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return null;

  const daily = data.daily_minutes.map((d) => ({ day: fmtShortDay(d.date), minutes: d.minutes }));
  const byTask = data.tasks.map((x) => ({
    name: x.title,
    [t("progress.doneLabel")]: +(x.done_minutes / 60).toFixed(1),
    [t("progress.plannedLabel")]: +(x.scheduled_minutes / 60).toFixed(1),
    [t("progress.remainingLabel")]: +(Math.max(0, x.remaining_minutes - x.scheduled_minutes) / 60).toFixed(1),
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="fade-in flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">{t("progress.title")}</h1>
          <p className="mt-1 text-ink-soft">{t("progress.subtitle")}</p>
        </div>
        <select className="input !w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[7, 14, 30].map((n) => (
            <option key={n} value={n}>
              {t("progress.range", { count: n })}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label={t("progress.totalTime")} value={fmtHours(data.total_minutes)} tone="brand" icon={<IconClock size={20} />} />
        <Stat label={t("progress.sessionsDone")} value={data.sessions_done} tone="emerald" icon={<IconCheck size={20} />} />
        <Stat label={t("progress.completion")} value={data.completion_rate === null ? "—" : `${Math.round(data.completion_rate * 100)}%`} tone="sky" icon={<IconInsights size={20} />} />
        <Stat label={t("progress.completed")} value={data.tasks_completed} tone="gold" icon={<IconStar size={20} />} />
      </div>

      <div className="fade-in flex flex-wrap items-center gap-3">
        <RobotSays>
          {data.completion_rate === null
            ? t("progress.noteEmpty")
            : data.completion_rate >= 0.8
              ? t("progress.noteGreat", { pct: Math.round(data.completion_rate * 100) })
              : t("progress.noteKeep", { pct: Math.round(data.completion_rate * 100) })}
        </RobotSays>
        <SourceTag kind="computed" />
      </div>

      <Card title={t("progress.daily")} icon={<IconInsights size={18} />}>
        {data.total_minutes === 0 ? (
          <p className="text-sm text-ink-soft">{t("progress.noData")}</p>
        ) : (
          <div className="h-56" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={he ? [...daily].reverse() : daily}>
                <CartesianGrid stroke="#efe8da" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis width={32} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e8e1d3" }} />
                <Bar dataKey="minutes" fill="#66bdb4" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {byTask.length > 0 && (
        <Card title={t("progress.byTask")} icon={<IconTasks size={18} />}>
          <div style={{ height: 60 + byTask.length * 44 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byTask} layout="vertical" margin={{ left: 20 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 12 }} orientation={he ? "right" : "left"} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e8e1d3" }} />
                <Legend />
                <Bar dataKey={t("progress.doneLabel")} stackId="a" fill="#398f89" />
                <Bar dataKey={t("progress.plannedLabel")} stackId="a" fill="#66bdb4" />
                <Bar dataKey={t("progress.remainingLabel")} stackId="a" fill="#e3d4b8" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
}
