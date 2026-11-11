"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Icon } from "@/components/layout/Icon";
import { Input } from "@/components/ui/Input";
import { planContent } from "@/lib/content/plan";
import { formatHistoryLine, type PlanHistoryItem } from "@/lib/services/historyReading";
import type { HistoryKind } from "@/lib/validators/history";

interface PlanHistoryProps {
  history: PlanHistoryItem[];
}

type LineListener = (item: PlanHistoryItem) => void;
type DropListener = (id: string) => void;

const lineListeners = new Set<LineListener>();
const dropListeners = new Set<DropListener>();
let tempHistory = 0;

/** Shows a plan change at once, before the saved line arrives. */
export function announceHistory(kind: HistoryKind, subject = ""): string {
  const item: PlanHistoryItem = {
    id: `tmp-history-${++tempHistory}`,
    kind,
    subject,
    at: new Date().toISOString(),
  };
  lineListeners.forEach((listener) => listener(item));
  return item.id;
}

/** Removes a line that the save rejected. */
export function dropHistoryLine(id: string) {
  dropListeners.forEach((listener) => listener(id));
}

/** Stable key so a server refresh replaces local lines only when they changed. */
function historySignature(rows: PlanHistoryItem[]): string {
  return JSON.stringify(rows.map((row) => [row.id, row.kind, row.subject]));
}

/** Shows when the change happened, in Argentina. */
function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(date);
}

/** One history line: the sentence and when it happened. */
function HistoryRow({ item }: { item: PlanHistoryItem }) {
  return (
    <li className="flex min-w-0 items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-wash text-cta">
        <Icon name="clock" className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-6 break-words text-ink">{formatHistoryLine(item)}</span>
        <span className="mt-0.5 block text-xs text-muted">{formatWhen(item.at)}</span>
      </span>
    </li>
  );
}

/** Keeps the lines whose sentence or date contains the typed text. */
function matchingHistory(rows: PlanHistoryItem[], query: string): PlanHistoryItem[] {
  const needle = query.trim().toLocaleLowerCase("es");
  if (!needle) return rows;
  return rows.filter((item) => {
    const haystack = `${formatHistoryLine(item)} ${formatWhen(item.at)}`.toLocaleLowerCase("es");
    return haystack.includes(needle);
  });
}

/** Plan changes stay behind a button. The full list opens in a dialog and can be searched. */
export function PlanHistory({ history }: PlanHistoryProps) {
  const [rows, setRows] = useState(history);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const signature = historySignature(history);
  const visible = matchingHistory(rows, query);

  useEffect(() => {
    setRows(history);
  }, [signature, history]);

  useEffect(() => {
    const onLine: LineListener = (item) => {
      setRows((current) => [item, ...current.filter((row) => row.id !== item.id)]);
    };
    const onDrop: DropListener = (id) => {
      setRows((current) => current.filter((row) => row.id !== id));
    };
    lineListeners.add(onLine);
    dropListeners.add(onDrop);
    return () => {
      lineListeners.delete(onLine);
      dropListeners.delete(onDrop);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLInputElement>("#history-search")?.focus();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  /** Closes the dialog and returns focus to the button that opened it. */
  function closeDialog() {
    setOpen(false);
    setQuery("");
    openerRef.current?.focus();
  }

  return (
    <section className="w-full min-w-0" aria-labelledby="plan-history-title">
      <h2 id="plan-history-title" className="text-[1.4rem] font-semibold text-ink">
        {planContent.historyTitle}
      </h2>
      <p className="mt-2 text-[13px] leading-6 text-muted">{planContent.historyLead}</p>
      <div className="mt-6 w-full min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-6">
        {rows.length === 0 ? (
          <p className="text-sm text-muted">{planContent.historyEmpty}</p>
        ) : (
          <button
            ref={openerRef}
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm font-medium text-cta transition-colors duration-200 hover:bg-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
          >
            <Icon name="clock" className="h-4 w-4" />
            {planContent.historyOpen}
          </button>
        )}
      </div>

      {open ? (
        <dialog
          ref={dialogRef}
          aria-labelledby="plan-history-dialog-title"
          onClose={closeDialog}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
          className="m-auto w-[min(36rem,calc(100%-2rem))] max-w-full rounded-2xl border border-border bg-surface p-0 text-ink shadow-[0_16px_48px_rgba(11,18,32,0.16)] backdrop:bg-[rgba(11,18,32,0.45)]"
        >
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="flex max-h-[min(36rem,calc(100dvh-2rem))] min-w-0 flex-col"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
              <h2 id="plan-history-dialog-title" className="text-lg font-semibold text-ink">
                {planContent.historyTitle}
              </h2>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label={planContent.historyClose}
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border text-primary transition-colors duration-200 hover:bg-wash hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6 6 18 18M18 6 6 18" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <div className="px-4 pt-4 sm:px-6">
              <Input
                id="history-search"
                label={planContent.historySearch}
                type="text"
                autoComplete="off"
                placeholder={planContent.historySearchPlaceholder}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {visible.length === 0 ? (
                <p className="text-sm text-muted" role="status">
                  {query.trim() ? planContent.historyNoMatch : planContent.historyEmpty}
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {visible.map((item) => (
                    <HistoryRow key={item.id} item={item} />
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        </dialog>
      ) : null}
    </section>
  );
}
