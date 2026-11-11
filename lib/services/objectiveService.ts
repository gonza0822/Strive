import mongoose from "mongoose";
import { connectMongo } from "@/lib/db/mongodb";
import { Category } from "@/lib/db/models/Category";
import { Objective } from "@/lib/db/models/Objective";
import { closeGap } from "@/lib/services/closeReadiness";
import { Metric } from "@/lib/db/models/Metric";
import { metricReached, type PlanMetricView } from "@/lib/services/metricReading";
import type { MetricKind } from "@/lib/validators/metric";
import { Milestone } from "@/lib/db/models/Milestone";
import { Plan } from "@/lib/db/models/Plan";
import { Task } from "@/lib/db/models/Task";
import { syncHealthForObjectives } from "@/lib/services/planEvaluation";
import type { HealthSnapshot } from "@/lib/services/planHealth";
import { recordHistory } from "@/lib/services/historyService";
import { progressByObjective, type TaskProgress } from "@/lib/services/planService";
import type {
  ObjectiveInput,
  ObjectivePriority,
  ObjectiveStatus,
} from "@/lib/validators/objective";

type Priority = ObjectivePriority;
type Status = ObjectiveStatus;

export interface ObjectiveListItem {
  id: string;
  name: string;
  categoryName: string;
  priority: Priority;
  status: Status;
  startDate: string | null;
  targetDate: string;
  progress: TaskProgress | null;
  health: HealthSnapshot | null;
  /** True when every task and milestone is done. A partial close stays false. */
  finished: boolean;
}

export interface ObjectiveDetail extends ObjectiveListItem {
  description: string;
  categoryId: string;
}

/** Parses a YYYY-MM-DD string as a UTC calendar date. */
function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Formats a stored calendar date as YYYY-MM-DD. */
function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** Calendar day in Argentina, so "today" matches the dates the user picks. */
function todayDateOnly(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

/** A draft becomes active once its start date has arrived, or immediately if it has none. */
function statusWhenStarted(status: Status, startDate: string): Status {
  if (status !== "BORRADOR") return status;
  if (!startDate || startDate <= todayDateOnly()) return "ACTIVO";
  return status;
}

/** Keeps close and archive on their own actions. The form cannot set those states. */
function statusFromForm(existing: Status | null, requested: Status, startDate: string): Status {
  if (existing === "COMPLETADO" || existing === "ARCHIVADO") return existing;
  if (requested === "COMPLETADO" || requested === "ARCHIVADO") {
    return statusWhenStarted(existing ?? "ACTIVO", startDate);
  }
  return statusWhenStarted(requested, startDate);
}

/** Promotes drafts whose start date is today or earlier. */
async function promoteStartedDrafts(ownerId: string): Promise<void> {
  const today = parseDateOnly(todayDateOnly());
  await Objective.updateMany(
    {
      ownerId,
      status: "BORRADOR",
      $or: [{ startDate: null }, { startDate: { $lte: today } }],
    },
    { $set: { status: "ACTIVO" } },
  );
}

/** True when the category is a system one or belongs to this user. */
async function categoryIsAllowed(categoryId: string, ownerId: string): Promise<boolean> {
  if (!mongoose.isValidObjectId(categoryId) || !mongoose.isValidObjectId(ownerId)) {
    return false;
  }

  const category = await Category.findOne({
    _id: categoryId,
    $or: [{ kind: "system" }, { kind: "user", ownerId }],
  }).select({ _id: 1 });

  return Boolean(category);
}

/** Objectives whose tasks and milestones are all done. */
async function finishedObjectiveIds(ownerId: string, objectiveIds: string[]): Promise<Set<string>> {
  const finished = new Set<string>();
  if (objectiveIds.length === 0) return finished;

  const plans = await Plan.find({ ownerId, objectiveId: { $in: objectiveIds } }).select("_id objectiveId").lean();
  const objectiveByPlan = new Map(plans.map((plan) => [String(plan._id), String(plan.objectiveId)]));
  const planIds = plans.map((plan) => plan._id);
  const [tasks, milestones, metrics] = await Promise.all([
    Task.find({ ownerId, planId: { $in: planIds } }).select("planId parentId status name").lean(),
    Milestone.find({ ownerId, planId: { $in: planIds } }).select("planId status name").lean(),
    Metric.find({ ownerId, planId: { $in: planIds } })
      .select("planId name kind currentValue targetValue successCriterion")
      .lean(),
  ]);

  const tasksByObjective = new Map<string, { id: string; parentId: string | null; name: string; done: boolean }[]>();
  for (const task of tasks) {
    const objectiveId = objectiveByPlan.get(String(task.planId));
    if (!objectiveId) continue;
    const bucket = tasksByObjective.get(objectiveId) ?? [];
    bucket.push({
      id: String(task._id),
      parentId: task.parentId ? String(task.parentId) : null,
      name: task.name,
      done: task.status === "COMPLETADA",
    });
    tasksByObjective.set(objectiveId, bucket);
  }

  const milestonesByObjective = new Map<string, { name: string; reached: boolean; cancelled: boolean }[]>();
  for (const milestone of milestones) {
    const objectiveId = objectiveByPlan.get(String(milestone.planId));
    if (!objectiveId) continue;
    const bucket = milestonesByObjective.get(objectiveId) ?? [];
    bucket.push({
      name: milestone.name,
      reached: milestone.status === "ALCANZADO",
      cancelled: milestone.status === "CANCELADO",
    });
    milestonesByObjective.set(objectiveId, bucket);
  }

  const metricsByObjective = new Map<string, { name: string; met: boolean; counts: boolean }[]>();
  for (const metric of metrics) {
    const objectiveId = objectiveByPlan.get(String(metric.planId));
    if (!objectiveId) continue;
    const view: Pick<PlanMetricView, "kind" | "currentValue" | "targetValue"> = {
      kind: metric.kind as MetricKind,
      currentValue: metric.currentValue,
      targetValue: metric.targetValue,
    };
    const bucket = metricsByObjective.get(objectiveId) ?? [];
    bucket.push({ name: metric.name, met: metricReached(view), counts: metric.successCriterion });
    metricsByObjective.set(objectiveId, bucket);
  }

  for (const objectiveId of objectiveIds) {
    const rows = tasksByObjective.get(objectiveId) ?? [];
    const parentIds = new Set(rows.map((task) => task.parentId).filter((id): id is string => Boolean(id)));
    const leaves = rows.filter((task) => !parentIds.has(task.id));
    if (closeGap(leaves, milestonesByObjective.get(objectiveId) ?? [], metricsByObjective.get(objectiveId) ?? []).ready) {
      finished.add(objectiveId);
    }
  }
  return finished;
}

/** Lists the signed-in user's objectives, newest first. */
export async function listObjectives(ownerId: string): Promise<ObjectiveListItem[]> {
  await connectMongo();
  await promoteStartedDrafts(ownerId);
  const objectives = await Objective.find({ ownerId })
    .sort({ updatedAt: -1 })
    .populate("categoryId", "name")
    .lean();

  const progress = await progressByObjective(
    ownerId,
    objectives.map((objective) => String(objective._id)),
  );
  const finished = await finishedObjectiveIds(
    ownerId,
    objectives.map((objective) => String(objective._id)),
  );
  const health = await syncHealthForObjectives(
    ownerId,
    objectives.map((objective) => ({
      id: String(objective._id),
      status: objective.status,
      startDate: objective.startDate,
      targetDate: objective.targetDate,
      createdAt:
        "createdAt" in objective && objective.createdAt instanceof Date ? objective.createdAt : new Date(),
    })),
  );

  return objectives.map((objective) => {
    const category = objective.categoryId as { name?: string } | null;
    const id = String(objective._id);
    return {
      id,
      name: objective.name,
      categoryName: category?.name ?? "",
      priority: objective.priority,
      status: objective.status,
      startDate: objective.startDate ? formatDateOnly(objective.startDate) : null,
      targetDate: formatDateOnly(objective.targetDate),
      progress: progress[id] ?? null,
      health: health[id] ?? null,
      finished: finished.has(id),
    };
  });
}

/** Loads one objective when it belongs to the user. */
export async function getObjective(
  ownerId: string,
  objectiveId: string,
): Promise<ObjectiveDetail | null> {
  await connectMongo();
  if (!mongoose.isValidObjectId(objectiveId)) return null;

  await promoteStartedDrafts(ownerId);
  const objective = await Objective.findOne({ _id: objectiveId, ownerId }).lean();
  if (!objective) return null;

  return {
    id: String(objective._id),
    name: objective.name,
    description: objective.description,
    categoryId: String(objective.categoryId),
    categoryName: "",
    priority: objective.priority,
    status: objective.status,
    startDate: objective.startDate ? formatDateOnly(objective.startDate) : null,
    targetDate: formatDateOnly(objective.targetDate),
    progress: null,
    health: null,
    finished: false,
  };
}

/** Creates an objective owned by the signed-in user. */
export async function createObjective(ownerId: string, input: ObjectiveInput) {
  await connectMongo();
  const allowed = await categoryIsAllowed(input.categoryId, ownerId);
  if (!allowed) {
    throw new Error("INVALID_CATEGORY");
  }

  const created = await Objective.create({
    ownerId,
    name: input.name,
    description: input.description,
    categoryId: input.categoryId,
    priority: input.priority,
    startDate: input.startDate ? parseDateOnly(input.startDate) : null,
    targetDate: parseDateOnly(input.targetDate),
    status: statusFromForm(null, input.status, input.startDate),
  });
  await recordHistory(ownerId, String(created._id), "OBJETIVO_CREADO", created.name);
  return created;
}

/** Updates an objective only when the user owns it. */
export async function updateObjective(
  ownerId: string,
  objectiveId: string,
  input: ObjectiveInput,
) {
  await connectMongo();
  if (!mongoose.isValidObjectId(objectiveId)) return null;

  const allowed = await categoryIsAllowed(input.categoryId, ownerId);
  if (!allowed) {
    throw new Error("INVALID_CATEGORY");
  }

  const existing = await Objective.findOne({ _id: objectiveId, ownerId }).select(
    "status completedAt startDate targetDate",
  );
  if (!existing) return null;

  const nextStatus = statusFromForm(existing.status, input.status, input.startDate);
  const completedAt = nextStatus === "COMPLETADO" ? existing.completedAt : null;

  const updated = await Objective.findOneAndUpdate(
    { _id: objectiveId, ownerId },
    {
      name: input.name,
      description: input.description,
      categoryId: input.categoryId,
      priority: input.priority,
      startDate: input.startDate ? parseDateOnly(input.startDate) : null,
      targetDate: parseDateOnly(input.targetDate),
      status: nextStatus,
      completedAt,
    },
    { returnDocument: "after" },
  );
  if (!updated) return null;

  const previousStart = existing.startDate ? formatDateOnly(existing.startDate) : "";
  const previousTarget = formatDateOnly(existing.targetDate);
  if (previousStart !== (input.startDate || "") || previousTarget !== input.targetDate) {
    await recordHistory(ownerId, objectiveId, "FECHA_MODIFICADA");
  }
  if (existing.status !== "PAUSADO" && nextStatus === "PAUSADO") {
    await recordHistory(ownerId, objectiveId, "OBJETIVO_PAUSADO");
  }
  if (existing.status === "PAUSADO" && (nextStatus === "ACTIVO" || nextStatus === "BORRADOR")) {
    await recordHistory(ownerId, objectiveId, "OBJETIVO_REANUDADO");
  }
  return updated;
}

/** Closes the objective on purpose and stores the day it was closed. */
export async function completeObjective(ownerId: string, objectiveId: string) {
  await connectMongo();
  if (!mongoose.isValidObjectId(objectiveId) || !mongoose.isValidObjectId(ownerId)) return null;

  return Objective.findOneAndUpdate(
    { _id: objectiveId, ownerId, status: { $nin: ["ARCHIVADO", "COMPLETADO"] } },
    { status: "COMPLETADO", completedAt: parseDateOnly(todayDateOnly()) },
    { returnDocument: "after" },
  );
}

/** Puts a closed objective back in progress and clears the completion date. */
export async function reopenObjective(ownerId: string, objectiveId: string) {
  await connectMongo();
  if (!mongoose.isValidObjectId(objectiveId) || !mongoose.isValidObjectId(ownerId)) return null;

  return Objective.findOneAndUpdate(
    { _id: objectiveId, ownerId, status: "COMPLETADO" },
    { status: "ACTIVO", completedAt: null },
    { returnDocument: "after" },
  );
}

/** Puts a cancelled objective back in progress. */
export async function resumeObjective(ownerId: string, objectiveId: string) {
  await connectMongo();
  if (!mongoose.isValidObjectId(objectiveId) || !mongoose.isValidObjectId(ownerId)) return null;

  return Objective.findOneAndUpdate(
    { _id: objectiveId, ownerId, status: "CANCELADO" },
    { status: "ACTIVO" },
    { returnDocument: "after" },
  );
}

/** Puts an archived objective back in progress so the plan can be edited. */
export async function reactivateObjective(ownerId: string, objectiveId: string) {
  await connectMongo();
  if (!mongoose.isValidObjectId(objectiveId)) return null;

  return Objective.findOneAndUpdate(
    { _id: objectiveId, ownerId, status: "ARCHIVADO" },
    { status: "ACTIVO" },
    { returnDocument: "after" },
  );
}

/** Marks the user's objective as archived. */
export async function archiveObjective(ownerId: string, objectiveId: string) {
  await connectMongo();
  if (!mongoose.isValidObjectId(objectiveId)) return null;

  return Objective.findOneAndUpdate(
    { _id: objectiveId, ownerId },
    { status: "ARCHIVADO" },
    { returnDocument: "after" },
  );
}
