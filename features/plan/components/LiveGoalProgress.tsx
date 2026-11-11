"use client";

import { useEffect, useState } from "react";
import { planContent } from "@/lib/content/plan";
import type { TaskProgress } from "@/lib/services/planService";

type ProgressListener = (progress: TaskProgress | null) => void;

const listeners = new Set<ProgressListener>();

/** Tells the summary the percentage the plan is already showing. */
export function publishPlanProgress(progress: TaskProgress | null) {
  listeners.forEach((listener) => listener(progress));
}

/** Listens for that percentage. */
export function subscribePlanProgress(listener: ProgressListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

type OverdueListener = (count: number) => void;

const overdueListeners = new Set<OverdueListener>();

/** Tells the summary how many milestones are past their date. */
export function publishOverdueMilestones(count: number) {
  overdueListeners.forEach((listener) => listener(count));
}

/** Listens for that overdue count. */
export function subscribeOverdueMilestones(listener: OverdueListener) {
  overdueListeners.add(listener);
  return () => {
    overdueListeners.delete(listener);
  };
}

/** Goal percentage. It follows the tasks on screen, then the saved plan. */
export function LiveGoalProgress({ initial }: { initial: TaskProgress | null }) {
  const [progress, setProgress] = useState(initial);

  useEffect(() => subscribePlanProgress(setProgress), []);

  const percent = progress?.percent ?? 0;

  return (
    <>
      <p className="mt-6 text-xs text-muted">{planContent.progressOfGoal}</p>
      <p className="mt-2 text-5xl font-bold tracking-tight text-ink">{percent}%</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#eff2f7]" aria-hidden>
        <div className="h-full w-full origin-left bg-cta" style={{ transform: `scaleX(${percent / 100})` }} />
      </div>
      <p className="mt-3 text-xs text-muted">
        {progress
          ? planContent.tasksCompleted
              .replace("{done}", String(progress.done))
              .replace("{total}", String(progress.total))
          : planContent.noTasks}
      </p>
    </>
  );
}
