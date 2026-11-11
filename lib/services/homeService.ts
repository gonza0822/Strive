import mongoose from "mongoose";
import { Milestone } from "@/lib/db/models/Milestone";
import { Plan } from "@/lib/db/models/Plan";
import { PlanItem } from "@/lib/db/models/PlanItem";
import { Task } from "@/lib/db/models/Task";
import { TaskDependency } from "@/lib/db/models/TaskDependency";
import { listObjectives, type ObjectiveListItem } from "@/lib/services/objectiveService";
import { todayInArgentina, type HealthBand } from "@/lib/services/planHealth";

const UPCOMING_LIMIT = 6;

const attention: Record<HealthBand, number> = {
  CRITICO: 0,
  ATRASADO: 1,
  EN_RIESGO: 2,
  EN_CAMINO: 3,
  ADELANTADO: 4,
  SIN_DATOS: 5,
};

export interface HomeObjective extends ObjectiveListItem {
  /** Whole days until the target date. Negative when that date already passed. */
  daysUntilTarget: number;
}

export interface HomeTaskItem {
  id: string;
  name: string;
  objectiveId: string;
  objectiveName: string;
}

export interface HomeMilestoneItem {
  id: string;
  name: string;
  objectiveId: string;
  objectiveName: string;
  targetDate: string;
}

export interface HomeView {
  hasAny: boolean;
  active: HomeObjective[];
  today: HomeTaskItem[];
  overdue: HomeMilestoneItem[];
  upcoming: HomeMilestoneItem[];
}

interface TaskRow {
  id: string;
  name: string;
  planId: string;
  stageId: string;
  parentId: string | null;
  status: string;
  sortOrder: number;
}

/** Whole days from one YYYY-MM-DD to another. Negative when the second day is earlier. */
function daysBetween(from: string, to: string): number {
  const fromDay = Date.parse(`${from}T00:00:00Z`);
  const toDay = Date.parse(`${to}T00:00:00Z`);
  return Math.round((toDay - fromDay) / 86_400_000);
}

/** Formats a stored calendar date as YYYY-MM-DD. */
function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** Puts the objectives that need attention first, then the ones whose date is closer. */
function byAttention(left: HomeObjective, right: HomeObjective): number {
  const leftBand = attention[left.health?.band ?? "SIN_DATOS"];
  const rightBand = attention[right.health?.band ?? "SIN_DATOS"];
  if (leftBand !== rightBand) return leftBand - rightBand;
  return left.daysUntilTarget - right.daysUntilTarget;
}

/** First pending leaf the person can do now. Tasks have no date, so “today” is the next free step. */
function nextOpenTask(
  tasks: TaskRow[],
  blocked: Set<string>,
  stageOrder: Map<string, number>,
): TaskRow | null {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const parentIds = new Set(tasks.map((task) => task.parentId).filter((id): id is string => Boolean(id)));
  const open = tasks.filter((task) => task.status === "PENDIENTE" && !parentIds.has(task.id) && !blocked.has(task.id));
  open.sort((left, right) => {
    const leftParent = left.parentId ? byId.get(left.parentId) : null;
    const rightParent = right.parentId ? byId.get(right.parentId) : null;
    const leftKey = [stageOrder.get(left.stageId) ?? 0, leftParent?.sortOrder ?? left.sortOrder, leftParent ? left.sortOrder : 0];
    const rightKey = [stageOrder.get(right.stageId) ?? 0, rightParent?.sortOrder ?? right.sortOrder, rightParent ? right.sortOrder : 0];
    return leftKey[0] - rightKey[0] || leftKey[1] - rightKey[1] || leftKey[2] - rightKey[2];
  });
  return open[0] ?? null;
}

/** Active objectives with health, the next free task, and the milestones that have a date. */
export async function getHome(ownerId: string): Promise<HomeView> {
  const empty: HomeView = { hasAny: false, active: [], today: [], overdue: [], upcoming: [] };
  if (!mongoose.isValidObjectId(ownerId)) return empty;

  const objectives = await listObjectives(ownerId);
  const today = todayInArgentina();
  const active = objectives
    .filter((objective) => objective.status === "ACTIVO")
    .map((objective) => ({ ...objective, daysUntilTarget: daysBetween(today, objective.targetDate) }))
    .sort(byAttention);

  if (active.length === 0) {
    return { ...empty, hasAny: objectives.length > 0 };
  }

  const activeIds = active.map((objective) => objective.id);
  const plans = await Plan.find({ ownerId, objectiveId: { $in: activeIds } }).select("_id objectiveId").lean();
  const objectiveByPlan = new Map(plans.map((plan) => [String(plan._id), String(plan.objectiveId)]));
  const nameByObjective = new Map(active.map((objective) => [objective.id, objective.name]));
  const planIds = plans.map((plan) => plan._id);

  const [tasks, dependencies, stages, milestones] = await Promise.all([
    Task.find({ ownerId, planId: { $in: planIds } }).select("planId stageId parentId name status sortOrder").lean(),
    TaskDependency.find({ ownerId, planId: { $in: planIds } }).select("predecessorId successorId").lean(),
    PlanItem.find({ ownerId, planId: { $in: planIds }, kind: "ETAPA" }).select("planId refId sortOrder").lean(),
    Milestone.find({ ownerId, planId: { $in: planIds } }).select("planId name status targetDate").lean(),
  ]);

  const rows: TaskRow[] = tasks.map((task) => ({
    id: String(task._id),
    name: task.name,
    planId: String(task.planId),
    stageId: String(task.stageId),
    parentId: task.parentId ? String(task.parentId) : null,
    status: task.status,
    sortOrder: task.sortOrder,
  }));
  const statusById = new Map(rows.map((task) => [task.id, task.status]));
  const blocked = new Set<string>();
  for (const link of dependencies) {
    const predecessor = statusById.get(String(link.predecessorId));
    if (predecessor && predecessor !== "COMPLETADA") blocked.add(String(link.successorId));
  }

  const stageOrder = new Map(stages.map((stage) => [`${String(stage.planId)}:${String(stage.refId)}`, stage.sortOrder]));
  const tasksByPlan = new Map<string, TaskRow[]>();
  for (const task of rows) {
    const bucket = tasksByPlan.get(task.planId) ?? [];
    bucket.push(task);
    tasksByPlan.set(task.planId, bucket);
  }

  const todayTasks: HomeTaskItem[] = [];
  for (const [planId, planTasks] of tasksByPlan) {
    const objectiveId = objectiveByPlan.get(planId);
    if (!objectiveId) continue;
    const order = new Map<string, number>();
    for (const [key, sortOrder] of stageOrder) {
      if (key.startsWith(`${planId}:`)) order.set(key.slice(planId.length + 1), sortOrder);
    }
    const next = nextOpenTask(planTasks, blocked, order);
    if (!next) continue;
    todayTasks.push({
      id: next.id,
      name: next.name,
      objectiveId,
      objectiveName: nameByObjective.get(objectiveId) ?? "",
    });
  }
  todayTasks.sort((left, right) => {
    const leftIndex = active.findIndex((objective) => objective.id === left.objectiveId);
    const rightIndex = active.findIndex((objective) => objective.id === right.objectiveId);
    return leftIndex - rightIndex;
  });

  const dated = milestones.flatMap((milestone) => {
    const date = milestone.targetDate ? formatDateOnly(milestone.targetDate) : null;
    const objectiveId = objectiveByPlan.get(String(milestone.planId));
    if (milestone.status !== "PENDIENTE" || !date || !objectiveId) return [];
    return [
      {
        id: String(milestone._id),
        name: milestone.name,
        objectiveId,
        objectiveName: nameByObjective.get(objectiveId) ?? "",
        targetDate: date,
      },
    ];
  });

  return {
    hasAny: true,
    active,
    today: todayTasks,
    overdue: dated.filter((milestone) => milestone.targetDate < today).sort((left, right) => left.targetDate.localeCompare(right.targetDate)),
    upcoming: dated
      .filter((milestone) => milestone.targetDate >= today)
      .sort((left, right) => left.targetDate.localeCompare(right.targetDate))
      .slice(0, UPCOMING_LIMIT),
  };
}
