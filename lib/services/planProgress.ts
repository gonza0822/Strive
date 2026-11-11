import type { TaskStatus } from "@/lib/validators/plan";

export interface TaskProgress {
  percent: number;
  done: number;
  total: number;
}

export interface WeightedTask {
  id: string;
  parentId: string | null;
  stageId: string;
  status: TaskStatus;
  weight: number;
}

interface Contribution {
  weight: number;
  ratio: number;
}

/** Turns missing or invalid stored weights into the equal-weight default. */
function safeWeight(weight: number): number {
  if (!Number.isInteger(weight) || weight < 1) return 1;
  return weight;
}

/** Weighted share of completed leaves. Empty sets have no percentage. */
function progressFrom(items: Contribution[]): TaskProgress | null {
  if (items.length === 0) return null;
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return null;
  const doneWeight = items.reduce((sum, item) => sum + item.weight * item.ratio, 0);
  const done = items.filter((item) => item.ratio === 1).length;
  return {
    percent: Math.round((doneWeight / totalWeight) * 100),
    done,
    total: items.length,
  };
}

/** Objective or stage percentage from leaf weights. Unset weights count as 1. */
export function weightedProgress(tasks: WeightedTask[]): TaskProgress | null {
  const parentIds = new Set(tasks.map((task) => task.parentId).filter((id): id is string => Boolean(id)));
  const leaves = tasks.filter((task) => !parentIds.has(task.id));
  return progressFrom(
    leaves.map((task) => ({
      weight: safeWeight(task.weight),
      ratio: task.status === "COMPLETADA" ? 1 : 0,
    })),
  );
}
