import { useEffect, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { RobotAvatar } from "./components/Robot";
import { IconAssistant, IconCalendar, IconHome, IconInsights, IconSettings, IconTasks } from "./components/icons";
import { applyLanguage } from "./i18n";
import { api } from "./lib/api";
import CalendarPage from "./pages/CalendarPage";
import ChatPage from "./pages/ChatPage";
import DashboardPage from "./pages/DashboardPage";
import ProgressPage from "./pages/ProgressPage";
import SettingsPage from "./pages/SettingsPage";
import TasksPage from "./pages/TasksPage";

export type Page = "dashboard" | "calendar" | "tasks" | "chat" | "progress" | "settings";
export type Navigate = (page: Page, chatDraft?: string) => void;

// סדר הניווט לפי האפיון: בית, משימות, העוזר, לוח שנה, תובנות (והגדרות בסוף)
const NAV: { page: Page; Icon: ComponentType<{ size?: number }> }[] = [
  { page: "dashboard", Icon: IconHome },
  { page: "tasks", Icon: IconTasks },
  { page: "chat", Icon: IconAssistant },
  { page: "calendar", Icon: IconCalendar },
  { page: "progress", Icon: IconInsights },
  { page: "settings", Icon: IconSettings },
];

function pageFromHash(): Page {
  const value = window.location.hash.replace("#/", "") as Page;
  return NAV.some((n) => n.page === value) ? value : "dashboard";
}

export default function App() {
  const { t } = useTranslation();
  const [page, setPage] = useState<Page>(pageFromHash());
  const [chatDraft, setChatDraft] = useState("");

  useEffect(() => {
    api.me().then((me) => applyLanguage(me.ui_language)).catch(() => applyLanguage("he"));
    const onHash = () => setPage(pageFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const navigate: Navigate = (next, draft) => {
    if (draft !== undefined) setChatDraft(draft);
    window.location.hash = `#/${next}`;
    setPage(next);
  };

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col p-4 md:flex">
        <div className="flex h-full flex-col rounded-(--radius-card) bg-surface p-4 shadow-(--shadow-soft) ring-1 ring-line/60">
          <div className="mb-8 flex items-center gap-3 px-1 pt-1">
            <RobotAvatar size={44} />
            <div>
              <div className="text-lg font-semibold tracking-tight text-ink">{t("app.name")}</div>
              <div className="text-xs text-ink-faint">{t("app.tagline")}</div>
            </div>
          </div>
          <nav className="flex flex-col gap-1">
            {NAV.map(({ page: p, Icon }) => (
              <button
                key={p}
                onClick={() => navigate(p)}
                aria-current={page === p ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-(--radius-control) px-3 py-2.5 text-start text-sm font-medium transition duration-200 ${
                  page === p ? "bg-turquoise-soft text-teal-deep" : "text-ink-soft hover:bg-cream hover:text-ink"
                }`}
              >
                <span className={`transition ${page === p ? "text-teal" : "text-ink-faint group-hover:text-teal"}`}>
                  <Icon size={20} />
                </span>
                {t(`nav.${p}`)}
              </button>
            ))}
          </nav>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8 md:ps-4">
          {page === "dashboard" && <DashboardPage navigate={navigate} />}
          {page === "calendar" && <CalendarPage />}
          {page === "tasks" && <TasksPage navigate={navigate} />}
          {page === "chat" && <ChatPage draft={chatDraft} onDraftUsed={() => setChatDraft("")} />}
          {page === "progress" && <ProgressPage />}
          {page === "settings" && <SettingsPage />}
        </main>
      </div>

      {/* ניווט תחתון במסך צר */}
      <nav className="fixed inset-x-3 bottom-3 z-20 flex justify-around rounded-(--radius-card) bg-surface/95 p-1.5 shadow-(--shadow-lift) ring-1 ring-line/60 backdrop-blur md:hidden">
        {NAV.map(({ page: p, Icon }) => (
          <button
            key={p}
            onClick={() => navigate(p)}
            aria-current={page === p ? "page" : undefined}
            className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[0.65rem] font-medium transition ${
              page === p ? "bg-turquoise-soft text-teal-deep" : "text-ink-faint"
            }`}
          >
            <Icon size={20} />
            <span className="truncate">{t(`nav.${p}`)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
