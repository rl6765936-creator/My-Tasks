import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ApprovalCard from "../components/ApprovalCard";
import { RobotAvatar, RobotHero } from "../components/Robot";
import { IconPlus, IconTrash } from "../components/icons";
import { ErrorBox, SourceTag } from "../components/ui";
import { api, type Approval, type ChatMessage, type Turn } from "../lib/api";
import { tList } from "../lib/format";

const LAST_THREAD = "daypilot.lastThread";

function remember(id: string | null) {
  try {
    if (id) localStorage.setItem(LAST_THREAD, id);
    else localStorage.removeItem(LAST_THREAD);
  } catch {
    /* אחסון הדפדפן לא זמין: לא נורא */
  }
}

function recall(): string | null {
  try {
    return localStorage.getItem(LAST_THREAD);
  } catch {
    return null;
  }
}

export default function ChatPage({ draft, onDraftUsed }: { draft: string; onDraftUsed: () => void }) {
  const { t } = useTranslation();
  const [threads, setThreads] = useState<{ id: string; title: string }[]>([]);
  const [threadId, setThreadId] = useState<string | null>(recall());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [approval, setApproval] = useState<Approval | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  const loadThreads = () => api.threads().then(setThreads).catch(setError);

  useEffect(() => {
    loadThreads();
  }, []);

  useEffect(() => {
    if (draft) {
      setInput(draft);
      onDraftUsed();
    }
  }, [draft, onDraftUsed]);

  useEffect(() => {
    if (!threadId) {
      setMessages([]);
      setApproval(null);
      return;
    }
    remember(threadId);
    api
      .thread(threadId)
      .then((th) => {
        setMessages(th.messages);
        setApproval(th.approval);
      })
      .catch(setError);
  }, [threadId]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, approval, busy]);

  const applyTurn = (turn: Turn) => {
    if (turn.reply) setMessages((m) => [...m, { role: "assistant", content: turn.reply! }]);
    setApproval(turn.approval);
  };

  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    setError(null);
    setBusy(true);
    let id = threadId;
    try {
      if (!id) {
        id = (await api.newThread()).id;
        setThreadId(id);
      }
      setMessages((m) => [...m, { role: "user", content: clean }]);
      setInput("");
      applyTurn(await api.send(id, clean));
      loadThreads();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const decide = async (action: "approve" | "reject" | "revise", feedback = "") => {
    if (!threadId) return;
    setError(null);
    setBusy(true);
    const label = action === "approve" ? t("chat.approve") : action === "reject" ? t("chat.reject") : `${t("chat.revise")}: ${feedback}`;
    setMessages((m) => [...m, { role: "user", content: label }]);
    setApproval(null);
    try {
      applyTurn(await api.decide(threadId, action, feedback));
    } catch (e) {
      setError(e);
      api.thread(threadId).then((th) => setApproval(th.approval)).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const removeThread = async () => {
    if (!threadId) return;
    setConfirmDelete(false);
    await api.deleteThread(threadId).catch(setError);
    setThreadId(null);
    remember(null);
    loadThreads();
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-5 md:h-[calc(100vh-4rem)]">
      <aside className="card hidden w-60 shrink-0 flex-col gap-2 !p-3 lg:flex">
        <button className="btn-primary w-full" onClick={() => { setThreadId(null); remember(null); }}>
          <IconPlus size={18} /> {t("chat.newChat")}
        </button>
        <div className="mt-3 px-2 text-xs font-medium text-ink-faint">{t("chat.history")}</div>
        <div className="flex flex-col gap-0.5 overflow-y-auto">
          {threads.map((th) => (
            <button
              key={th.id}
              onClick={() => setThreadId(th.id)}
              className={`truncate rounded-xl px-3 py-2 text-start text-sm transition ${
                th.id === threadId ? "bg-turquoise-soft font-medium text-teal-deep" : "text-ink-soft hover:bg-cream hover:text-ink"
              }`}
              title={th.title}
            >
              {th.title || th.id}
            </button>
          ))}
        </div>
      </aside>

      <section className="card flex min-w-0 flex-1 flex-col !p-0">
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-3">
            <RobotAvatar size={40} />
            <div>
              <h1 className="font-semibold text-ink">{t("nav.chat")}</h1>
              <p className="text-xs text-ink-faint">{t("chat.subtitle")}</p>
            </div>
          </div>
          {threadId && messages.length > 0 && (
            confirmDelete ? (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-ink-soft">{t("chat.confirmDelete")}</span>
                <button className="btn-ghost !px-3 !py-1 !text-xs" onClick={() => setConfirmDelete(false)}>{t("tasks.cancel")}</button>
                <button className="btn !bg-danger !px-3 !py-1 !text-xs text-white" onClick={removeThread}>{t("tasks.confirmYes")}</button>
              </div>
            ) : (
              <button className="flex items-center gap-1 rounded-full p-2 text-xs text-ink-faint hover:bg-danger-soft hover:text-danger" onClick={() => setConfirmDelete(true)}>
                <IconTrash size={16} /> <span className="hidden sm:inline">{t("chat.deleteChat")}</span>
              </button>
            )
          )}
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto bg-linear-to-b from-surface to-cream/40 p-5">
          {messages.length === 0 && !busy && (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <RobotHero className="h-44 w-40" />
              <p className="text-xl font-semibold text-ink">{t("chat.empty")}</p>
              <p className="max-w-md text-sm leading-6 text-ink-soft">{t("chat.emptyHint")}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {tList("chat.examples").map((ex) => (
                  <button key={ex} className="rounded-full bg-surface px-4 py-2 text-sm text-ink-soft ring-1 ring-line transition hover:bg-turquoise-soft hover:text-teal-deep hover:ring-turquoise/40" onClick={() => send(ex)}>
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`fade-in flex items-end gap-2.5 ${m.role === "user" ? "justify-start" : "flex-row-reverse justify-start"}`}>
              {m.role === "assistant" && <RobotAvatar size={32} />}
              <div
                className={`max-w-[78%] whitespace-pre-wrap px-4 py-2.5 text-sm leading-6 ${
                  m.role === "user"
                    ? "rounded-2xl rounded-ee-md bg-primary text-white shadow-(--shadow-glow)"
                    : "rounded-2xl rounded-es-md bg-surface text-ink shadow-(--shadow-soft) ring-1 ring-line/60"
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {approval && <ApprovalCard approval={approval} busy={busy} onDecide={decide} />}
          {busy && (
            <div className="flex flex-row-reverse items-center justify-start gap-2.5">
              <RobotAvatar size={32} />
              <div className="flex items-center gap-1.5 rounded-2xl bg-surface px-4 py-3 shadow-(--shadow-soft) ring-1 ring-line/60" aria-label={t("chat.thinking")}>
                <span className="h-2 w-2 animate-bounce rounded-full bg-turquoise [animation-delay:-0.3s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-turquoise [animation-delay:-0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-turquoise" />
              </div>
            </div>
          )}
          {error ? <ErrorBox error={error} /> : null}
          <div ref={bottom} />
        </div>

        <form
          className="flex items-center gap-2 border-t border-line p-3"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input
            className="input flex-1 !rounded-full !px-5"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={approval ? t("chat.waitingApproval") : t("chat.placeholder")}
            disabled={busy || !!approval}
            maxLength={4000}
          />
          <button className="btn-primary !rounded-full" disabled={busy || !!approval || !input.trim()}>
            {t("chat.send")}
          </button>
        </form>
        <div className="flex justify-center pb-2"><SourceTag kind="ai" /></div>
      </section>
    </div>
  );
}
