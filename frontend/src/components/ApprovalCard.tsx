import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Approval } from "../lib/api";
import { RobotAvatar } from "./Robot";
import { IconCheck, IconEdit, IconPlus } from "./icons";
import { Chip, SourceTag } from "./ui";

// כרטיס ההצעה שממתינה לאישור. הכפתורים שולחים Command(resume=...) לגרף דרך ה-API.
export default function ApprovalCard({
  approval,
  busy,
  onDecide,
}: {
  approval: Approval;
  busy: boolean;
  onDecide: (action: "approve" | "reject" | "revise", feedback?: string) => void;
}) {
  const { t } = useTranslation();
  const [revising, setRevising] = useState(false);
  const [feedback, setFeedback] = useState("");
  const p = approval.proposal;

  return (
    <div className="fade-in rounded-(--radius-card) bg-surface p-5 shadow-(--shadow-lift) ring-2 ring-sand/70">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2.5 font-semibold text-ink">
          <RobotAvatar size={30} />
          {t("chat.approvalTitle")}
        </h3>
        <div className="flex items-center gap-2">
          {!p.feasible && <Chip tone="amber">{t("chat.notFeasible")}</Chip>}
          <SourceTag kind="ai" />
        </div>
      </div>
      <pre className="whitespace-pre-wrap rounded-2xl bg-cream p-4 font-sans text-sm leading-7 text-ink">
        {approval.display}
      </pre>
      <p className="mt-2 text-xs text-ink-faint">{t("chat.approvalNote")}</p>

      {revising ? (
        <div className="mt-3 flex flex-col gap-2">
          <textarea
            className="input min-h-20"
            value={feedback}
            placeholder={t("chat.revisePlaceholder")}
            onChange={(e) => setFeedback(e.target.value)}
            autoFocus
          />
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy || !feedback.trim()} onClick={() => onDecide("revise", feedback.trim())}>
              {t("chat.sendRevise")}
            </button>
            <button className="btn-ghost" onClick={() => setRevising(false)}>
              {t("tasks.cancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy} onClick={() => onDecide("approve")}>
            <IconCheck size={16} /> {t("chat.approve")}
          </button>
          <button className="btn-soft" disabled={busy} onClick={() => setRevising(true)}>
            <IconEdit size={16} /> {t("chat.revise")}
          </button>
          <button className="btn-ghost" disabled={busy} onClick={() => onDecide("reject")}>
            <IconPlus size={16} className="rotate-45" /> {t("chat.reject")}
          </button>
        </div>
      )}
    </div>
  );
}
