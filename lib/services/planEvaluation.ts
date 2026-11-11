import mongoose from "mongoose";
import { connectMongo } from "@/lib/db/mongodb";
import { Milestone } from "@/lib/db/models/Milestone";
import { Plan } from "@/lib/db/models/Plan";
import { PlanEvaluation } from "@/lib/db/models/PlanEvaluation";
import { Task } from "@/lib/db/models/Task";
import {
  calendarDayInArgentina,
  evaluateHealth,
  todayInArgentina,
  type HealthInput,
  type HealthSnapshot,
} from "@/lib/services/planHealth";
import { weightedProgress, type WeightedTask } from "@/lib/services/planProgress";
import type { ObjectiveStatus } from "@/lib/validators/objective";
import type { TaskStatus } from "@/lib/validators/plan";

interface ObjectiveClock {
  id: string;
  status: ObjectiveStatus;
  startDate: Date | null;
  targetDate: Date;
  createdAt: Date;
}

/** Formats a stored calendar date as YYYY-MM-DD. */
function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** Stable key so an unchanged comparison is not stored again. */
function fingerprint(snapshot: HealthSnapshot): string {
  return [
    snapshot.band,
    snapshot.progressPercent,
    snapshot.expectedPercent ?? "",
    snapshot.overdueMilestones,
    snapshot.overdueTasks,
    snapshot.estimatedDate ?? "",
    snapshot.reason,
  ].join("|");
}

/** Reads a stored row back into the view the screen uses. */
function snapshotFrom(row: {
  health: HealthSnapshot["band"];
  progressPercent: number;
  expectedPercent?: number | null;
  deviation?: number | null;
  overdueMilestones: number;
  overdueTasks: number;
  estimatedDate?: Date | null;
  reason: string;
}): HealthSnapshot {
  return {
    band: row.health,
    progressPercent: row.progressPercent,
    expectedPercent: row.expectedPercent ?? null,
    deviation: row.deviation ?? null,
    overdueMilestones: row.overdueMilestones,
    overdueTasks: row.overdueTasks,
    estimatedDate: row.estimatedDate ? formatDateOnly(row.estimatedDate) : null,
    reason: row.reason,
  };
}

/** Saves the comparison unless this plan is paused and already has one. */
export async function storeHealth(
  ownerId: string,
  planId: mongoose.Types.ObjectId,
  objective: ObjectiveClock,
  input: HealthInput,
): Promise<HealthSnapshot> {
  const latest = await PlanEvaluation.findOne({ ownerId, planId }).sort({ createdAt: -1 });
  if (objective.status === "PAUSADO" && latest) return snapshotFrom(latest);

  const snapshot = evaluateHealth(input);
  const frozen = objective.status === "PAUSADO";
  if (latest && !frozen && fingerprint(snapshotFrom(latest)) === fingerprint(snapshot)) {
    return snapshotFrom(latest);
  }

  const created = await PlanEvaluation.create({
    ownerId,
    planId,
    objectiveId: objective.id,
    health: snapshot.band,
    progressPercent: snapshot.progressPercent,
    expectedPercent: snapshot.expectedPercent,
    deviation: snapshot.deviation,
    overdueMilestones: snapshot.overdueMilestones,
    overdueTasks: snapshot.overdueTasks,
    estimatedDate: snapshot.estimatedDate ? new Date(`${snapshot.estimatedDate}T00:00:00Z`) : null,
    reason: snapshot.reason,
    frozen,
  });
  return snapshotFrom(created);
}

/** Compares every listed objective with its date and stores a new row only when it changed. */
export async function syncHealthForObjectives(
  ownerId: string,
  objectives: ObjectiveClock[],
): Promise<Record<string, HealthSnapshot>> {
  const result: Record<string, HealthSnapshot> = {};
  if (objectives.length === 0 || !mongoose.isValidObjectId(ownerId)) return result;

  await connectMongo();
  const today = todayInArgentina();
  const ids = objectives.map((objective) => objective.id);
  const plans = await Plan.find({ ownerId, objectiveId: { $in: ids } }).select("_id objectiveId").lean();
  const planByObjective = new Map(plans.map((plan) => [String(plan.objectiveId), plan._id]));
  const planIds = plans.map((plan) => plan._id);

  const [tasks, milestones] = await Promise.all([
    Task.find({ ownerId, planId: { $in: planIds } }).select("planId stageId parentId status weight").lean(),
    Milestone.find({ ownerId, planId: { $in: planIds } }).select("planId status targetDate").lean(),
  ]);

  const tasksByPlan = new Map<string, WeightedTask[]>();
  for (const task of tasks) {
    const key = String(task.planId);
    const bucket = tasksByPlan.get(key) ?? [];
    bucket.push({
      id: String(task._id),
      parentId: task.parentId ? String(task.parentId) : null,
      stageId: String(task.stageId),
      status: task.status as TaskStatus,
      weight: task.weight ?? 1,
    });
    tasksByPlan.set(key, bucket);
  }

  const overdueByPlan = new Map<string, number>();
  for (const milestone of milestones) {
    const date = milestone.targetDate ? formatDateOnly(milestone.targetDate) : null;
    if (milestone.status !== "PENDIENTE" || !date || date >= today) continue;
    const key = String(milestone.planId);
    overdueByPlan.set(key, (overdueByPlan.get(key) ?? 0) + 1);
  }

  for (const objective of objectives) {
    const planId = planByObjective.get(objective.id);
    if (!planId) {
      result[objective.id] = evaluateHealth({
        today,
        startDate: objective.startDate ? formatDateOnly(objective.startDate) : null,
        createdOn: calendarDayInArgentina(objective.createdAt),
        targetDate: formatDateOnly(objective.targetDate),
        progressPercent: 0,
        taskCount: 0,
        overdueMilestones: 0,
        overdueTasks: 0,
      });
      continue;
    }

    const progress = weightedProgress(tasksByPlan.get(String(planId)) ?? []);
    result[objective.id] = await storeHealth(ownerId, planId, objective, {
      today,
      startDate: objective.startDate ? formatDateOnly(objective.startDate) : null,
      createdOn: calendarDayInArgentina(objective.createdAt),
      targetDate: formatDateOnly(objective.targetDate),
      progressPercent: progress?.percent ?? 0,
      taskCount: progress?.total ?? 0,
      overdueMilestones: overdueByPlan.get(String(planId)) ?? 0,
      overdueTasks: 0,
    });
  }

  return result;
}
