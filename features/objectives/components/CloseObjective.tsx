"use client";

import { useEffect, useRef, useState } from "react";
import { completeObjectiveAction, reopenObjectiveAction } from "@/features/objectives/actions";
import { CompletionBurst } from "@/features/objectives/components/CompletionBurst";
import { Button } from "@/components/ui/Button";
import { planContent } from "@/lib/content/plan";
import { closeGap, type CloseGap, type CloseMetric } from "@/lib/services/closeReadiness";
import { todayInArgentina } from "@/lib/services/planHealth";
import type { ObjectiveStatus } from "@/lib/validators/objective";

type LockListener = (locked: boolean) => void;
type GapListener = (gap: CloseGap) => void;

const lockListeners = new Set<LockListener>();
const gapListeners = new Set<GapListener>();
let retainedTasks: { name: string; done: boolean }[] = [];
let retainedMilestones: { name: string; reached: boolean; cancelled: boolean }[] = [];
let retainedMetrics: CloseMetric[] = [];

/** Tells the plan to lock or unlock as soon as close or reopen is clicked. */
export function publishPlanLocked(locked: boolean) {
  lockListeners.forEach((listener) => listener(locked));
}

/** Listens for that lock. */
export function subscribePlanLocked(listener: LockListener) {
  lockListeners.add(listener);
  return () => {
    lockListeners.delete(listener);
  };
}

/** Follows a close, reopen or resume that happened before the page caught up. */
export function usePlanLocked(locked: boolean): boolean {
  const [held, setHeld] = useState<boolean | null>(null);
  useEffect(() => subscribePlanLocked(setHeld), []);
  return held ?? locked;
}

/** Rebuilds the banner from the latest tasks, milestones and results. */
function emitCloseGap() {
  const gap = closeGap(retainedTasks, retainedMilestones, retainedMetrics);
  gapListeners.forEach((listener) => listener(gap));
}

/** Tells the banner which tasks and milestones are still open. Results already published stay. */
export function publishCloseGap(
  tasks: { name: string; done: boolean }[],
  milestones: { name: string; reached: boolean; cancelled: boolean }[],
) {
  retainedTasks = tasks;
  retainedMilestones = milestones;
  emitCloseGap();
}

/** Tells the banner which results must be reached before the plan looks ready. */
export function publishMetricReadiness(metrics: CloseMetric[]) {
  retainedMetrics = metrics;
  emitCloseGap();
}

/** Listens for that list. */
export function subscribeCloseGap(listener: GapListener) {
  gapListeners.add(listener);
  return () => {
    gapListeners.delete(listener);
  };
}

/** Shows a stored calendar day without shifting it. */
function formatDay(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** Joins the open names into one sentence. */
function missingLine(gap: CloseGap): string {
  const items = [
    ...gap.missingTasks.map((name) => `«${name}»`),
    ...gap.missingMilestones.map((name) => planContent.closeMilestone.replace("{name}", name)),
    ...gap.missingMetrics.map((name) => planContent.closeMetric.replace("{name}", name)),
  ];
  if (items.length === 0) return planContent.closeEmpty;
  const list = items.length === 1 ? items[0] : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
  return planContent.closeMissing.replace("{items}", list);
}

interface CloseObjectiveProps {
  objectiveId: string;
  name: string;
  status: ObjectiveStatus;
  completedAt: string | null;
  initialGap: CloseGap;
}

/** Suggests closing, or closes with a warning, and can reopen. Nothing closes by itself. */
export function CloseObjective({ objectiveId, name, status, completedAt, initialGap }: CloseObjectiveProps) {
  const [closed, setClosed] = useState(status === "COMPLETADO");
  const [closedOn, setClosedOn] = useState(completedAt);
  const [gap, setGap] = useState(initialGap);
  const [burst, setBurst] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const closedRef = useRef(closed);
  closedRef.current = closed;
  const held = status === "ARCHIVADO" || status === "CANCELADO";

  useEffect(() => subscribeCloseGap(setGap), []);

  /** Paints the next state and restores it if that save is the latest one and fails. */
  function apply(nextClosed: boolean, save: () => Promise<boolean>) {
    const ticket = generation.current + 1;
    generation.current = ticket;
    const previousClosed = closedRef.current;
    const previousDate = closedOn;
    closedRef.current = nextClosed;
    setError(null);
    setClosed(nextClosed);
    setClosedOn(nextClosed ? todayInArgentina() : null);
    setBurst(nextClosed && gap.ready);
    publishPlanLocked(nextClosed);
    void save().then((saved) => {
      if (ticket !== generation.current) return;
      if (!saved) {
        closedRef.current = previousClosed;
        setClosed(previousClosed);
        setClosedOn(previousDate);
        setBurst(false);
        publishPlanLocked(previousClosed);
        setError(planContent.errors.save);
      }
    });
  }

  if (held) return null;

  const finished = closed && gap.ready;
  const closedDay = formatDay(closedOn ?? todayInArgentina());

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-wash p-5 sm:flex-row sm:items-center">
      {burst ? <CompletionBurst onDone={() => setBurst(false)} /> : null}
      <div className="min-w-0 flex-1" aria-live="polite">
        {finished ? (
          <>
            <p className="text-base font-semibold tracking-tight text-ink">{planContent.completedCheer}</p>
            <p className="mt-1 text-sm leading-5 text-ink">
              {planContent.completedPhrase.replace("{name}", name)}
            </p>
            <p className="mt-1 text-[13px] leading-5 text-muted">
              {planContent.completedBody.replace("{date}", closedDay)}
            </p>
          </>
        ) : (
          <>
            {closed || gap.ready ? (
              <p className="text-sm font-semibold text-ink">
                {closed ? planContent.closedTitle : planContent.closeReadyTitle}
              </p>
            ) : null}
            <p className={closed || gap.ready ? "mt-1 text-[13px] leading-5 text-muted" : "text-sm leading-5 text-ink"}>
              {closed
                ? planContent.closedBody.replace("{date}", closedDay)
                : gap.ready
                  ? planContent.closeReadyBody
                  : missingLine(gap)}
            </p>
          </>
        )}
        {error ? (
          <p className="mt-1 text-xs text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <Button
        type="button"
        variant={closed || !gap.ready ? "secondary" : "primary"}
        className="w-full sm:w-auto"
        onClick={() => {
          const nextClosed = !closedRef.current;
          apply(nextClosed, () =>
            nextClosed ? completeObjectiveAction(objectiveId) : reopenObjectiveAction(objectiveId),
          );
        }}
      >
        {closed ? planContent.reopenObjective : planContent.closeObjective}
      </Button>
    </div>
  );
}
