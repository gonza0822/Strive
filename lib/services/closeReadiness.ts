export interface CloseMetric {
  name: string;
  met: boolean;
  /** When true, the plan is not ready to close until this result is met. */
  counts: boolean;
}

export interface CloseGap {
  ready: boolean;
  missingTasks: string[];
  missingMilestones: string[];
  missingMetrics: string[];
}

/** Says whether the plan is finished, and names what is still open. */
export function closeGap(
  tasks: { name: string; done: boolean }[],
  milestones: { name: string; reached: boolean; cancelled: boolean }[],
  metrics: CloseMetric[] = [],
): CloseGap {
  const activeMilestones = milestones.filter((milestone) => !milestone.cancelled);
  const missingTasks = tasks.filter((task) => !task.done).map((task) => task.name);
  const missingMilestones = activeMilestones
    .filter((milestone) => !milestone.reached)
    .map((milestone) => milestone.name);
  const missingMetrics = metrics.filter((metric) => metric.counts && !metric.met).map((metric) => metric.name);
  const hasWork = tasks.length > 0 || activeMilestones.length > 0;
  return {
    ready: hasWork && missingTasks.length === 0 && missingMilestones.length === 0 && missingMetrics.length === 0,
    missingTasks,
    missingMilestones,
    missingMetrics,
  };
}
