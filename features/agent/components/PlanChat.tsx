"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Icon } from "@/components/layout/Icon";
import { Button } from "@/components/ui/Button";
import { agentContent } from "@/lib/content/agent";
import { planContent } from "@/lib/content/plan";
import type { Proposal } from "@/lib/validators/agent";
import type { AgentMessageView } from "@/lib/services/agentService";

interface PlanChatProps {
  open: boolean;
  messages: AgentMessageView[];
  draft: string;
  sending: boolean;
  decidingId: string | null;
  error: string | null;
  targetDate: string;
  onOpen: () => void;
  onClose: () => void;
  onDraft: (value: string) => void;
  onSend: () => void;
  onAccept: (messageId: string) => void;
  onReject: (messageId: string) => void;
}

/** Shows a yes/no result as Sí or No. Other kinds keep the number. */
function metricReading(kind: Proposal["metrics"][number]["kind"], value: number): string {
  if (kind !== "SI_NO") return String(value);
  return value === 1 ? planContent.metricYes : planContent.metricNo;
}

/** Where a proposed resource hangs, in the same words as the plan. */
function resourcePlace(resource: Proposal["resources"][number]): string {
  if (resource.place === "ETAPA" && resource.placeName) {
    return planContent.onStage.replace("{name}", resource.placeName);
  }
  if (resource.place === "TAREA" && resource.placeName) {
    return planContent.onTask.replace("{name}", resource.placeName);
  }
  return planContent.onObjective;
}

/** Three dots beside Pensando. They pulse unless motion is reduced. */
function ThinkingDots({ still }: { still: boolean }) {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <motion.span
          key={index}
          className="size-1.5 rounded-full bg-cta"
          animate={still ? { opacity: 1, scale: 1 } : { opacity: [0.35, 1, 0.35], scale: [1, 1.35, 1] }}
          transition={
            still
              ? { duration: 0 }
              : { duration: 1.1, repeat: Infinity, ease: "easeInOut", delay: index * 0.16 }
          }
        />
      ))}
    </span>
  );
}

/** Where a new stage will sit once it is accepted. */
function stagePlace(stage: Proposal["stages"][number]): string {
  if (stage.tasksOnly) return agentContent.placeOnStage.replace("{name}", stage.name);
  const anchor = stage.beforeStageName ?? stage.beforeMilestoneName;
  return anchor ? agentContent.placeBefore.replace("{name}", anchor) : agentContent.placeEnd;
}

/** Formats the objective date without shifting the calendar day. */
function formatDay(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** Side chat. A proposal inside a reply is saved only after it is accepted. */
export function PlanChat({
  open,
  messages,
  draft,
  sending,
  decidingId,
  error,
  targetDate,
  onOpen,
  onClose,
  onDraft,
  onSend,
  onAccept,
  onReject,
}: PlanChatProps) {
  const shouldReduceMotion = useReducedMotion();
  const openerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (wasOpen.current) openerRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [open, messages, sending]);

  return (
    <>
      {open ? null : (
        <button
          ref={openerRef}
          type="button"
          onClick={onOpen}
          aria-label={agentContent.open}
          className="fixed right-4 bottom-4 z-30 inline-flex size-12 cursor-pointer items-center justify-center rounded-full bg-cta text-white shadow-sm hover:bg-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta focus-visible:ring-offset-2"
        >
          <motion.span
            className="inline-flex"
            animate={shouldReduceMotion ? undefined : { scale: [1, 1.18, 1] }}
            transition={
              shouldReduceMotion ? undefined : { duration: 1.8, repeat: Infinity, ease: "easeInOut" }
            }
          >
            <Icon name="sparkles" className="h-5 w-5" />
          </motion.span>
        </button>
      )}
      <AnimatePresence>
        {open ? (
          <motion.aside
            role="complementary"
            aria-label={agentContent.title}
            initial={shouldReduceMotion ? false : { opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, x: 16 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 right-0 z-40 flex w-full min-w-0 flex-col border-l border-border bg-surface shadow-[0_8px_30px_rgba(21,35,62,0.08)] sm:w-[22.5rem]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Icon name="sparkles" className="h-4 w-4 text-cta" />
                  <p className="text-sm font-semibold text-ink">{agentContent.title}</p>
                </div>
                <p className="mt-1 text-[13px] leading-5 text-muted">{agentContent.lead}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={agentContent.close}
                className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
              >
                <Icon name="x" className="h-5 w-5" />
              </button>
            </div>
            <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
              {messages.length === 0 && !sending ? (
                <p className="text-sm leading-6 text-muted">{agentContent.empty}</p>
              ) : null}
              {messages.map((message) => (
                <div key={message.id} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
                  <div
                    className={
                      message.role === "user"
                        ? "max-w-[90%] rounded-lg bg-wash px-3 py-2 text-sm leading-6 text-ink"
                        : "max-w-[95%] min-w-0 rounded-lg border border-border bg-background px-3 py-2"
                    }
                  >
                    <p className="text-sm leading-6 break-words text-ink">{message.body}</p>
                    {message.proposal && message.proposalState === "pending" ? (
                      <div className="mt-3 border-t border-border pt-3">
                        {message.proposal.stages.length > 0 ? (
                          <ol className="space-y-3">
                            {message.proposal.stages.map((stage, stageIndex) => (
                              <li key={`${stage.name}-${stageIndex}`} className="min-w-0">
                                <p className="text-sm font-semibold text-ink">{stage.name}</p>
                                <p className="text-sm text-muted">{stagePlace(stage)}</p>
                                <ul className="mt-1 space-y-1">
                                  {stage.tasks.map((task, taskIndex) => (
                                    <li key={`${task.name}-${taskIndex}`} className="text-sm text-muted">
                                      {task.name}
                                    </li>
                                  ))}
                                </ul>
                              </li>
                            ))}
                          </ol>
                        ) : null}
                        {message.proposal.milestones.length > 0 ? (
                          <ul className="mt-3 space-y-2">
                            {message.proposal.milestones.map((milestone, index) => (
                              <li key={`${milestone.name}-${index}`} className="text-sm text-ink">
                                {milestone.name}
                                <span className="mt-0.5 block text-sm text-muted">
                                  {milestone.afterStageName
                                    ? agentContent.milestoneAfter.replace("{name}", milestone.afterStageName)
                                    : agentContent.placeEnd}
                                </span>
                                <span className="mt-0.5 block text-xs text-muted">
                                  {agentContent.milestoneOn.replace("{date}", formatDay(targetDate))}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {message.proposal.metrics.length > 0 ? (
                          <ul className="mt-3 space-y-2">
                            {message.proposal.metrics.map((metric, index) => (
                              <li key={`${metric.name}-${index}`} className="min-w-0">
                                <p className="text-sm font-semibold text-ink">{metric.name}</p>
                                <p className="text-sm text-muted">
                                  {planContent.metricKind} · {planContent.metricKinds[metric.kind]}
                                </p>
                                <p className="text-sm text-muted">
                                  {planContent.metricCurrent} {metricReading(metric.kind, metric.currentValue)}
                                  {metric.unit ? ` ${metric.unit}` : ""}
                                </p>
                                <p className="text-sm text-muted">
                                  {planContent.metricTarget} {metricReading(metric.kind, metric.targetValue)}
                                  {metric.unit ? ` ${metric.unit}` : ""}
                                </p>
                                <p className="text-sm text-muted">
                                  {planContent.metricSuccess} ·{" "}
                                  {metric.successCriterion ? planContent.metricYes : planContent.metricNo}
                                </p>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {message.proposal.resources.length > 0 ? (
                          <ul className="mt-3 space-y-2">
                            {message.proposal.resources.map((resource, index) => (
                              <li key={`${resource.name}-${index}`} className="min-w-0">
                                <p className="text-sm font-semibold text-ink">{resource.name}</p>
                                <p className="text-sm text-muted">
                                  {planContent.resourceKind} · {planContent.resourceKinds[resource.kind]}
                                </p>
                                <p className="text-sm text-muted">{resourcePlace(resource)}</p>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => onAccept(message.id)}
                            disabled={decidingId !== null}
                          >
                            {agentContent.accept}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => onReject(message.id)}
                            disabled={decidingId !== null}
                          >
                            {agentContent.reject}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                    {message.proposalState === "accepted" ? (
                      <p className="mt-2 text-xs font-medium text-cta">{agentContent.added}</p>
                    ) : null}
                    {message.proposalState === "rejected" ? (
                      <p className="mt-2 text-xs text-muted">{agentContent.dismissed}</p>
                    ) : null}
                  </div>
                </div>
              ))}
              {sending ? (
                <p className="flex items-center gap-2 text-sm text-muted" role="status">
                  <ThinkingDots still={Boolean(shouldReduceMotion)} />
                  {agentContent.thinking}
                </p>
              ) : null}
              {error ? (
                <p className="text-sm text-danger" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
            <form
              className="border-t border-border p-4"
              onSubmit={(event) => {
                event.preventDefault();
                onSend();
              }}
            >
              <label htmlFor="agent-message" className="sr-only">
                {agentContent.messageLabel}
              </label>
              <textarea
                ref={inputRef}
                id="agent-message"
                value={draft}
                maxLength={500}
                rows={2}
                placeholder={agentContent.placeholder}
                disabled={sending}
                onChange={(event) => onDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    onSend();
                  }
                }}
                className="w-full resize-none rounded-md border border-border bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-muted focus:border-cta focus:outline-none focus:ring-2 focus:ring-cta/25 disabled:cursor-not-allowed disabled:opacity-50"
              />
              <Button type="submit" className="mt-3 w-full" disabled={sending || draft.trim().length === 0} aria-busy={sending}>
                {agentContent.send}
              </Button>
            </form>
          </motion.aside>
        ) : null}
      </AnimatePresence>
    </>
  );
}
