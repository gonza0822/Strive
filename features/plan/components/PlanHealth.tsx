"use client";

import { useEffect, useState } from "react";
import { HealthNote } from "@/features/plan/components/HealthNote";
import {
  subscribeOverdueMilestones,
  subscribePlanProgress,
} from "@/features/plan/components/LiveGoalProgress";
import { evaluateHealth, type HealthClock, type HealthSnapshot } from "@/lib/services/planHealth";
import type { TaskProgress } from "@/lib/services/planProgress";

interface PlanHealthProps {
  paused: boolean;
  clock: HealthClock;
  initial: HealthSnapshot;
  initialProgress: TaskProgress | null;
}

/** Health under the percentage. A tick updates the sentence before the save returns. */
export function PlanHealth({ paused, clock, initial, initialProgress }: PlanHealthProps) {
  const [progress, setProgress] = useState(initialProgress);
  const [overdueMilestones, setOverdueMilestones] = useState(initial.overdueMilestones);

  useEffect(() => subscribePlanProgress(setProgress), []);
  useEffect(() => subscribeOverdueMilestones(setOverdueMilestones), []);

  const snapshot = paused
    ? initial
    : evaluateHealth({
        ...clock,
        progressPercent: progress?.percent ?? 0,
        taskCount: progress?.total ?? 0,
        overdueMilestones,
        overdueTasks: initial.overdueTasks,
      });

  return (
    <div className="mt-5">
      <HealthNote snapshot={snapshot} paused={paused} />
    </div>
  );
}
