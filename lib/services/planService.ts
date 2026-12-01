import mongoose from "mongoose";
import { connectMongo } from "@/lib/db/mongodb";
import "@/lib/db/models/Category"; // Registers Category so populate works on a cold server.
import { Milestone } from "@/lib/db/models/Milestone";
import { TaskDependency } from "@/lib/db/models/TaskDependency";
import { Objective } from "@/lib/db/models/Objective";
import { Plan } from "@/lib/db/models/Plan";
import { PlanItem } from "@/lib/db/models/PlanItem";
import { Stage } from "@/lib/db/models/Stage";
import { Task } from "@/lib/db/models/Task";
import type { ObjectivePriority, ObjectiveStatus } from "@/lib/validators/objective";
import type {
  MilestoneInput,
  MilestoneStatus,
  StageInput,
  TaskDependencyInput,
  TaskInput,
  TaskStatus,
} from "@/lib/validators/plan";
import { closeGap, type CloseGap } from "@/lib/services/closeReadiness";
import { dropResourceAssignments, loadPlanResources, presentPlanResources, type PlanResourceView } from "@/lib/services/resourceService";
import { loadPlanMetrics } from "@/lib/services/metricService";
import { loadPlanNotes, type PlanNoteView } from "@/lib/services/noteService";
import { loadPlanHistory, recordHistory } from "@/lib/services/historyService";
import type { PlanHistoryItem } from "@/lib/services/historyReading";
import { metricReached, type PlanMetricView } from "@/lib/services/metricReading";
import { storeHealth } from "@/lib/services/planEvaluation";
import {
  calendarDayInArgentina,
  todayInArgentina,
  type HealthClock,
  type HealthSnapshot,
} from "@/lib/services/planHealth";
import { weightedProgress, type TaskProgress, type WeightedTask } from "@/lib/services/planProgress";

export type { TaskProgress };

export interface PlanTaskView {
  id: string;
  name: string;
  done: boolean;
  weight: number;
  /** Set when this task's percentage comes from its subtasks. */
  progress: number | null;
  /** Tasks that must be finished before this one can be completed. */
  dependsOn: { id: string; name: string }[];
  subtasks: PlanTaskView[];
}

export interface PlanStageView {
  id: string;
  name: string;
  progress: TaskProgress | null;
  tasks: PlanTaskView[];
}

export type MilestoneViewStatus = MilestoneStatus | "ATRASADO";

export interface PlanMilestoneView {
  id: string;
  name: string;
  status: MilestoneViewStatus;
  reached: boolean;
  cancelled: boolean;
  targetDate: string | null;
}

export type PlanRoadItem =
  | { id: string; kind: "stage"; stage: PlanStageView }
  | { id: string; kind: "milestone"; milestone: PlanMilestoneView };

export interface ObjectivePlanView {
  id: string;
  name: string;
  categoryName: string;
  priority: ObjectivePriority;
  status: ObjectiveStatus;
  startDate: string | null;
  targetDate: string;
  progress: TaskProgress | null;
  health: HealthSnapshot;
  healthClock: HealthClock;
  completedAt: string | null;
  closeGap: CloseGap;
  items: PlanRoadItem[];
  resources: PlanResourceView[];
  metrics: PlanMetricView[];
  notes: PlanNoteView[];
  history: PlanHistoryItem[];
}

/** Formats a stored calendar date as YYYY-MM-DD. */
function formatDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** Stores a calendar day at UTC midnight. */
function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Today's calendar day in UTC, matching stored dates. */
function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Pending milestone past its date reads as overdue. Reaching it never changes progress. */
function milestoneView(milestone: {
  _id: mongoose.Types.ObjectId;
  name: string;
  status: MilestoneStatus;
  targetDate?: Date | null;
}): PlanMilestoneView {
  const targetDate = milestone.targetDate ? formatDateOnly(milestone.targetDate) : null;
  const overdue = milestone.status === "PENDIENTE" && targetDate !== null && targetDate < todayUtc();
  return {
    id: String(milestone._id),
    name: milestone.name,
    status: overdue ? "ATRASADO" : milestone.status,
    reached: milestone.status === "ALCANZADO",
    cancelled: milestone.status === "CANCELADO",
    targetDate,
  };
}

/** Maps a stored task into the weight calculator. Missing weight counts as 1. */
function asWeighted(task: {
  _id: mongoose.Types.ObjectId;
  parentId?: mongoose.Types.ObjectId | null;
  stageId: mongoose.Types.ObjectId;
  status: TaskStatus;
  weight?: number;
}): WeightedTask {
  return {
    id: String(task._id),
    parentId: task.parentId ? String(task.parentId) : null,
    stageId: String(task.stageId),
    status: task.status,
    weight: task.weight ?? 1,
  };
}

interface StoredTask {
  _id: mongoose.Types.ObjectId;
  parentId?: mongoose.Types.ObjectId | null;
  stageId: mongoose.Types.ObjectId;
  name: string;
  status: TaskStatus;
  weight?: number;
}

/** Nests one level of subtasks under each stage task. */
function taskViews(tasks: StoredTask[]): PlanTaskView[] {
  const children = new Map<string, typeof tasks>();
  const roots = tasks.filter((task) => {
    if (!task.parentId) return true;
    const key = String(task.parentId);
    const bucket = children.get(key) ?? [];
    bucket.push(task);
    children.set(key, bucket);
    return false;
  });

  return roots.map((task) => {
    const subs = children.get(String(task._id)) ?? [];
    const subViews: PlanTaskView[] = subs.map((sub) => ({
      id: String(sub._id),
      name: sub.name,
      done: sub.status === "COMPLETADA",
      weight: sub.weight ?? 1,
      progress: null,
      dependsOn: [],
      subtasks: [],
    }));
    const progress = subs.length === 0 ? null : weightedProgress(subs.map(asWeighted));
    return {
      id: String(task._id),
      name: task.name,
      done: subs.length === 0 ? task.status === "COMPLETADA" : subs.every((sub) => sub.status === "COMPLETADA"),
      weight: task.weight ?? 1,
      progress: progress?.percent ?? null,
      dependsOn: [],
      subtasks: subViews,
    };
  });
}

/** True when Mongo rejected a duplicate unique key. */
function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === 11000
  );
}

/** Returns the objective's single plan, creating it the first time. */
async function ensurePlan(ownerId: string, objectiveId: string) {
  const existing = await Plan.findOne({ ownerId, objectiveId });
  if (existing) return existing;

  try {
    return await Plan.create({ ownerId, objectiveId });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    return Plan.findOne({ ownerId, objectiveId });
  }
}

/** Loads the plan that belongs to this user and objective. */
async function ownedPlan(ownerId: string, objectiveId: string) {
  if (!mongoose.isValidObjectId(ownerId) || !mongoose.isValidObjectId(objectiveId)) {
    return null;
  }
  return Plan.findOne({ ownerId, objectiveId });
}

/** Plan edits stop while the objective is archived, cancelled or already closed. */
async function editablePlan(ownerId: string, objectiveId: string) {
  if (!mongoose.isValidObjectId(objectiveId)) return null;
  const objective = await Objective.findOne({ _id: objectiveId, ownerId }).select("status");
  if (!objective || objective.status === "ARCHIVADO" || objective.status === "COMPLETADO" || objective.status === "CANCELADO") return null;
  return ownedPlan(ownerId, objectiveId);
}

/** Next position at the end of a stage or plan list. */
async function nextSortOrder(
  model: typeof Stage | typeof Task,
  filter:
    | { planId: mongoose.Types.ObjectId }
    | { stageId: mongoose.Types.ObjectId; parentId: mongoose.Types.ObjectId | null },
): Promise<number> {
  const last = await model.findOne(filter).sort({ sortOrder: -1 }).select("sortOrder").lean();
  return (last?.sortOrder ?? -1) + 1;
}

/** Progress of each objective from leaf weights. Objectives with no tasks are omitted. */
export async function progressByObjective(
  ownerId: string,
  objectiveIds: string[],
): Promise<Record<string, TaskProgress>> {
  const result: Record<string, TaskProgress> = {};
  if (objectiveIds.length === 0 || !mongoose.isValidObjectId(ownerId)) return result;

  await connectMongo();
  const plans = await Plan.find({ ownerId, objectiveId: { $in: objectiveIds } })
    .select("objectiveId")
    .lean();
  if (plans.length === 0) return result;

  const objectiveByPlan = new Map(plans.map((plan) => [String(plan._id), String(plan.objectiveId)]));
  const tasks = await Task.find({ ownerId, planId: { $in: plans.map((plan) => plan._id) } })
    .select("planId stageId parentId status weight")
    .lean();

  const grouped = new Map<string, WeightedTask[]>();
  for (const task of tasks) {
    const objectiveId = objectiveByPlan.get(String(task.planId));
    if (!objectiveId) continue;
    const bucket = grouped.get(objectiveId) ?? [];
    bucket.push(asWeighted(task));
    grouped.set(objectiveId, bucket);
  }

  for (const [objectiveId, objectiveTasks] of grouped) {
    const progress = weightedProgress(objectiveTasks);
    if (progress) result[objectiveId] = progress;
  }
  return result;
}

/** Builds missing stage entries and drops entries whose stage or milestone is gone. */
async function syncRoad(ownerId: string, planId: mongoose.Types.ObjectId) {
  const [stages, milestones, items] = await Promise.all([
    Stage.find({ ownerId, planId }).sort({ sortOrder: 1, createdAt: 1 }).select("_id").lean(),
    Milestone.find({ ownerId, planId }).select("_id").lean(),
    PlanItem.find({ ownerId, planId }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
  ]);

  const stageIds = new Set(stages.map((stage) => String(stage._id)));
  const milestoneIds = new Set(milestones.map((milestone) => String(milestone._id)));
  const orphanIds = items
    .filter((item) =>
      item.kind === "ETAPA" ? !stageIds.has(String(item.refId)) : !milestoneIds.has(String(item.refId)),
    )
    .map((item) => item._id);
  if (orphanIds.length > 0) {
    await PlanItem.deleteMany({ _id: { $in: orphanIds }, ownerId, planId });
  }

  const covered = new Set(
    items.filter((item) => item.kind === "ETAPA" && stageIds.has(String(item.refId))).map((item) => String(item.refId)),
  );
  const missing = stages.filter((stage) => !covered.has(String(stage._id)));
  if (missing.length > 0) {
    const start = items.reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1;
    await PlanItem.bulkWrite(
      missing.map((stage, offset) => ({
        updateOne: {
          filter: { planId, kind: "ETAPA", refId: stage._id },
          update: {
            $setOnInsert: {
              ownerId,
              planId,
              kind: "ETAPA",
              refId: stage._id,
              sortOrder: start + offset,
            },
          },
          upsert: true,
        },
      })),
    );
  }

  if (orphanIds.length === 0 && missing.length === 0) return items;
  return PlanItem.find({ ownerId, planId }).sort({ sortOrder: 1, createdAt: 1 }).lean();
}

/** Rewrites road positions so the visible order is the plan item list. */
async function writeRoadOrder(
  ownerId: string,
  planId: mongoose.Types.ObjectId,
  itemIds: mongoose.Types.ObjectId[],
) {
  await Promise.all(
    itemIds.map((id, index) => PlanItem.updateOne({ _id: id, ownerId, planId }, { sortOrder: index })),
  );
}

/** Objective plus its stages, milestones and tasks, for the signed-in owner only. */
export async function getObjectivePlan(
  ownerId: string,
  objectiveId: string,
): Promise<ObjectivePlanView | null> {
  await connectMongo();
  if (!mongoose.isValidObjectId(objectiveId) || !mongoose.isValidObjectId(ownerId)) {
    return null;
  }

  const objective = await Objective.findOne({ _id: objectiveId, ownerId })
    .populate("categoryId", "name")
    .lean();
  if (!objective) return null;

  const plan = await ensurePlan(ownerId, objectiveId);
  if (!plan) return null;

  const [stages, tasks, milestones, road, dependencies, storedResources, metrics, notes, history] = await Promise.all([
    Stage.find({ ownerId, planId: plan._id }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
    Task.find({ ownerId, planId: plan._id }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
    Milestone.find({ ownerId, planId: plan._id }).lean(),
    syncRoad(ownerId, plan._id),
    TaskDependency.find({ ownerId, planId: plan._id }).lean(),
    loadPlanResources(ownerId, plan._id),
    loadPlanMetrics(ownerId, plan._id),
    loadPlanNotes(ownerId, plan._id),
    loadPlanHistory(ownerId, objectiveId),
  ]);

  const tasksByStage = new Map<string, typeof tasks>();
  for (const task of tasks) {
    const key = String(task.stageId);
    const bucket = tasksByStage.get(key) ?? [];
    bucket.push(task);
    tasksByStage.set(key, bucket);
  }

  const category = objective.categoryId as { name?: string } | null;
  const createdOn =
    "createdAt" in objective && objective.createdAt instanceof Date
      ? calendarDayInArgentina(objective.createdAt)
      : todayInArgentina();
  const today = todayInArgentina();
  const progress = weightedProgress(tasks.map(asWeighted));
  const overdueMilestones = milestones.filter((milestone) => {
    const date = milestone.targetDate ? formatDateOnly(milestone.targetDate) : null;
    return milestone.status === "PENDIENTE" && date !== null && date < today;
  }).length;
  const healthClock: HealthClock = {
    today,
    startDate: objective.startDate ? formatDateOnly(objective.startDate) : null,
    createdOn,
    targetDate: formatDateOnly(objective.targetDate),
  };
  const health = await storeHealth(ownerId, plan._id, {
    id: String(objective._id),
    status: objective.status,
    startDate: objective.startDate,
    targetDate: objective.targetDate,
    createdAt: "createdAt" in objective && objective.createdAt instanceof Date ? objective.createdAt : new Date(),
  }, {
    ...healthClock,
    progressPercent: progress?.percent ?? 0,
    taskCount: progress?.total ?? 0,
    overdueMilestones,
    overdueTasks: 0,
  });
  const nameById = new Map(tasks.map((task) => [String(task._id), task.name]));
  const depsBySuccessor = new Map<string, { id: string; name: string }[]>();
  for (const dependency of dependencies) {
    const name = nameById.get(String(dependency.predecessorId));
    if (!name) continue;
    const key = String(dependency.successorId);
    const bucket = depsBySuccessor.get(key) ?? [];
    bucket.push({ id: String(dependency.predecessorId), name });
    depsBySuccessor.set(key, bucket);
  }
  const withDependencies = (task: PlanTaskView): PlanTaskView => ({
    ...task,
    dependsOn: depsBySuccessor.get(task.id) ?? [],
    subtasks: task.subtasks.map(withDependencies),
  });
  const stageViews = new Map<string, PlanStageView>(
    stages.map((stage) => {
      const stageTasks = tasksByStage.get(String(stage._id)) ?? [];
      return [
        String(stage._id),
        {
          id: String(stage._id),
          name: stage.name,
          progress: weightedProgress(stageTasks.map(asWeighted)),
          tasks: taskViews(stageTasks).map(withDependencies),
        },
      ];
    }),
  );
  const milestoneViews = new Map(milestones.map((milestone) => [String(milestone._id), milestoneView(milestone)]));
  const items: PlanRoadItem[] = [];
  for (const item of road) {
    if (item.kind === "ETAPA") {
      const stage = stageViews.get(String(item.refId));
      if (stage) items.push({ id: String(item._id), kind: "stage", stage });
    } else {
      const milestone = milestoneViews.get(String(item.refId));
      if (milestone) items.push({ id: String(item._id), kind: "milestone", milestone });
    }
  }

  return {
    id: String(objective._id),
    name: objective.name,
    categoryName: category?.name ?? "",
    priority: objective.priority,
    status: objective.status,
    startDate: objective.startDate ? formatDateOnly(objective.startDate) : null,
    targetDate: formatDateOnly(objective.targetDate),
    progress,
    health,
    healthClock,
    completedAt:
      "completedAt" in objective && objective.completedAt instanceof Date
        ? formatDateOnly(objective.completedAt)
        : null,
    closeGap: closeGap(
      tasks
        .filter((task) => !tasks.some((other) => String(other.parentId ?? "") === String(task._id)))
        .map((task) => ({ name: task.name, done: task.status === "COMPLETADA" })),
      milestones.map((milestone) => ({
        name: milestone.name,
        reached: milestone.status === "ALCANZADO",
        cancelled: milestone.status === "CANCELADO",
      })),
      metrics.map((metric) => ({
        name: metric.name,
        met: metricReached(metric),
        counts: metric.successCriterion,
      })),
    ),
    items,
    notes,
    history,
    resources: presentPlanResources(
      storedResources,
      { id: String(objective._id), name: objective.name },
      new Map(stages.map((stage) => [String(stage._id), stage.name])),
      new Map(tasks.map((task) => [String(task._id), task.name])),
    ),
    metrics,
  };
}

/** Moves a new stage to sit just before the named one. An unknown name stays at the end. */
export async function placeStageBefore(
  ownerId: string,
  objectiveId: string,
  stageId: string,
  beforeStageName: string,
) {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(stageId) || !beforeStageName) return false;

  const [items, stages] = await Promise.all([
    syncRoad(ownerId, plan._id),
    Stage.find({ ownerId, planId: plan._id }).select("name").lean(),
  ]);
  const nameById = new Map(stages.map((stage) => [String(stage._id), stage.name]));
  const movingIndex = items.findIndex((item) => item.kind === "ETAPA" && String(item.refId) === stageId);
  if (movingIndex < 0) return false;

  const sequence = items.map((item) => item._id);
  const [moving] = sequence.splice(movingIndex, 1);
  const anchorIndex = sequence.findIndex((id) => {
    const item = items.find((row) => String(row._id) === String(id));
    return item?.kind === "ETAPA" && nameById.get(String(item.refId)) === beforeStageName;
  });
  if (!moving || anchorIndex < 0) return false;
  sequence.splice(anchorIndex, 0, moving);
  await writeRoadOrder(ownerId, plan._id, sequence);
  return true;
}

/** Moves a new stage to sit just before the named milestone. An unknown name stays at the end. */
export async function placeStageBeforeMilestone(
  ownerId: string,
  objectiveId: string,
  stageId: string,
  beforeMilestoneName: string,
) {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(stageId) || !beforeMilestoneName) return false;

  const [items, milestones] = await Promise.all([
    syncRoad(ownerId, plan._id),
    Milestone.find({ ownerId, planId: plan._id }).select("name").lean(),
  ]);
  const nameById = new Map(milestones.map((milestone) => [String(milestone._id), milestone.name]));
  const movingIndex = items.findIndex((item) => item.kind === "ETAPA" && String(item.refId) === stageId);
  if (movingIndex < 0) return false;

  const sequence = items.map((item) => item._id);
  const [moving] = sequence.splice(movingIndex, 1);
  const anchorIndex = sequence.findIndex((id) => {
    const item = items.find((row) => String(row._id) === String(id));
    return item?.kind === "HITO" && nameById.get(String(item.refId)) === beforeMilestoneName;
  });
  if (!moving || anchorIndex < 0) return false;
  sequence.splice(anchorIndex, 0, moving);
  await writeRoadOrder(ownerId, plan._id, sequence);
  return true;
}

/** Appends a stage on the user's plan for this objective. */
export async function addStage(ownerId: string, input: StageInput) {
  await connectMongo();
  const objective = await Objective.findOne({ _id: input.objectiveId, ownerId }).select("status");
  if (!objective || objective.status === "ARCHIVADO" || objective.status === "COMPLETADO" || objective.status === "CANCELADO") return null;

  const plan = await ensurePlan(ownerId, input.objectiveId);
  if (!plan) return null;

  const stage = await Stage.create({
    ownerId,
    planId: plan._id,
    name: input.name,
    sortOrder: await nextSortOrder(Stage, { planId: plan._id }),
  });
  await syncRoad(ownerId, plan._id);
  await recordHistory(ownerId, input.objectiveId, "ALCANCE_SUMADO", stage.name);
  return stage;
}

/** Appends a task, or one subtask when parentId is a top-level task of that stage. */
export async function addTask(ownerId: string, input: TaskInput) {
  await connectMongo();
  const plan = await editablePlan(ownerId, input.objectiveId);
  if (!plan) return null;

  const stage = await Stage.findOne({ _id: input.stageId, ownerId, planId: plan._id }).select("_id");
  if (!stage) return null;

  if (input.parentId) {
    const parent = await Task.findOne({
      _id: input.parentId,
      ownerId,
      planId: plan._id,
      stageId: stage._id,
      parentId: null,
    }).select("_id stageId");
    if (!parent) return null;

    const subtask = await Task.create({
      ownerId,
      planId: plan._id,
      stageId: parent.stageId,
      parentId: parent._id,
      name: input.name,
      status: "PENDIENTE",
      weight: 1,
      sortOrder: await nextSortOrder(Task, { stageId: parent.stageId, parentId: parent._id }),
    });
    await recordHistory(ownerId, input.objectiveId, "ALCANCE_SUMADO", subtask.name);
    return subtask;
  }

  const task = await Task.create({
    ownerId,
    planId: plan._id,
    stageId: stage._id,
    parentId: null,
    name: input.name,
    status: "PENDIENTE",
    weight: 1,
    sortOrder: await nextSortOrder(Task, { stageId: stage._id, parentId: null }),
  });
  await recordHistory(ownerId, input.objectiveId, "ALCANCE_SUMADO", task.name);
  return task;
}

/** True when every leaf in the stage is done. A stage with no tasks is not finished. */
async function stageLeavesDone(
  ownerId: string,
  planId: mongoose.Types.ObjectId,
  stageId: mongoose.Types.ObjectId,
): Promise<boolean> {
  const tasks = await Task.find({ ownerId, planId, stageId }).select("_id parentId status").lean();
  const parents = new Set(tasks.filter((task) => task.parentId).map((task) => String(task.parentId)));
  const leaves = tasks.filter((task) => !parents.has(String(task._id)));
  return leaves.length > 0 && leaves.every((task) => task.status === "COMPLETADA");
}

/** A leaf is finished when it is completed. A parent is finished when every subtask is. */
async function isFinished(ownerId: string, planId: mongoose.Types.ObjectId, taskId: mongoose.Types.ObjectId) {
  const children = await Task.find({ ownerId, planId, parentId: taskId }).select("status").lean();
  if (children.length > 0) return children.every((child) => child.status === "COMPLETADA");
  const task = await Task.findOne({ _id: taskId, ownerId, planId }).select("status").lean();
  return task?.status === "COMPLETADA";
}

/** True when making successor wait on predecessor would loop back. */
async function closesCycle(
  ownerId: string,
  planId: mongoose.Types.ObjectId,
  successorId: string,
  predecessorId: string,
) {
  const links = await TaskDependency.find({ ownerId, planId }).select("predecessorId successorId").lean();
  const waitingFor = new Map<string, string[]>();
  for (const link of links) {
    const key = String(link.successorId);
    const bucket = waitingFor.get(key) ?? [];
    bucket.push(String(link.predecessorId));
    waitingFor.set(key, bucket);
  }
  const pending = [predecessorId];
  const seen = new Set<string>();
  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || seen.has(current)) continue;
    if (current === successorId) return true;
    seen.add(current);
    pending.push(...(waitingFor.get(current) ?? []));
  }
  return false;
}

/** Sets a task to done or pending. The percentage is never stored. */
export async function setTaskStatus(ownerId: string, objectiveId: string, taskId: string, status: TaskStatus) {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(taskId)) return null;

  const task = await Task.findOne({ _id: taskId, ownerId, planId: plan._id }).select("_id name status stageId");
  if (!task) return null;
  const hasChildren = await Task.exists({ ownerId, planId: plan._id, parentId: task._id });
  if (hasChildren) return null;
  if (task.status === status) return task;

  if (status === "COMPLETADA") {
    const links = await TaskDependency.find({ ownerId, planId: plan._id, successorId: task._id })
      .select("predecessorId")
      .lean();
    for (const link of links) {
      if (!(await isFinished(ownerId, plan._id, link.predecessorId))) return null;
    }
  }

  if (status === "PENDIENTE") {
    const links = await TaskDependency.find({ ownerId, planId: plan._id, predecessorId: task._id })
      .select("successorId")
      .lean();
    for (const link of links) {
      if (await isFinished(ownerId, plan._id, link.successorId)) return null;
    }
  }

  const updated = await Task.findOneAndUpdate(
    { _id: task._id, ownerId, planId: plan._id },
    { status },
    { returnDocument: "after" },
  );
  if (!updated) return null;

  if (status === "COMPLETADA") {
    await recordHistory(ownerId, objectiveId, "TAREA_COMPLETADA", task.name);
    if (await stageLeavesDone(ownerId, plan._id, task.stageId)) {
      const stage = await Stage.findOne({ _id: task.stageId, ownerId, planId: plan._id }).select("name");
      if (stage) await recordHistory(ownerId, objectiveId, "ETAPA_COMPLETADA", stage.name);
    }
  } else if (task.status === "COMPLETADA") {
    await recordHistory(ownerId, objectiveId, "TAREA_REABIERTA", task.name);
  }
  return updated;
}

/** Sets the weight of a leaf task. Parents take their weight from subtasks. */
export async function setTaskWeight(
  ownerId: string,
  objectiveId: string,
  taskId: string,
  weight: number,
) {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(taskId)) return null;

  const task = await Task.findOne({ _id: taskId, ownerId, planId: plan._id }).select("_id");
  if (!task) return null;
  const hasChildren = await Task.exists({ ownerId, planId: plan._id, parentId: task._id });
  if (hasChildren) return null;

  return Task.findOneAndUpdate(
    { _id: task._id, ownerId, planId: plan._id },
    { weight },
    { returnDocument: "after" },
  );
}

/** Removes a stage and its tasks from the user's plan. */
export async function removeStage(ownerId: string, objectiveId: string, stageId: string) {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(stageId)) return null;

  const stage = await Stage.findOneAndDelete({ _id: stageId, ownerId, planId: plan._id });
  if (!stage) return null;

  const removedTasks = await Task.find({ ownerId, planId: plan._id, stageId: stage._id }).select("_id").lean();
  const removedIds = removedTasks.map((task) => task._id);
  if (removedIds.length > 0) {
    await TaskDependency.deleteMany({
      ownerId,
      planId: plan._id,
      $or: [{ predecessorId: { $in: removedIds } }, { successorId: { $in: removedIds } }],
    });
  }
  await Task.deleteMany({ ownerId, planId: plan._id, stageId: stage._id });
  await PlanItem.deleteMany({ ownerId, planId: plan._id, kind: "ETAPA", refId: stage._id });
  await dropResourceAssignments(ownerId, plan._id, [stage._id, ...removedIds]);
  await recordHistory(ownerId, objectiveId, "ALCANCE_QUITADO", stage.name);
  return stage;
}

/** Removes one task and, if it has them, its subtasks. */
export async function removeTask(ownerId: string, objectiveId: string, taskId: string) {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(taskId)) return null;

  const task = await Task.findOne({ _id: taskId, ownerId, planId: plan._id }).select("_id name");
  if (!task) return null;

  const children = await Task.find({ ownerId, planId: plan._id, parentId: task._id }).select("_id").lean();
  const removedIds = [task._id, ...children.map((child) => child._id)];
  await TaskDependency.deleteMany({
    ownerId,
    planId: plan._id,
    $or: [{ predecessorId: { $in: removedIds } }, { successorId: { $in: removedIds } }],
  });
  await Task.deleteMany({
    ownerId,
    planId: plan._id,
    $or: [{ _id: task._id }, { parentId: task._id }],
  });
  await dropResourceAssignments(ownerId, plan._id, removedIds);
  await recordHistory(ownerId, objectiveId, "ALCANCE_QUITADO", task.name);
  return task;
}

/** Makes one task wait until another in the same plan is finished. */
export async function addTaskDependency(ownerId: string, input: TaskDependencyInput) {
  await connectMongo();
  const plan = await editablePlan(ownerId, input.objectiveId);
  if (!plan || input.successorId === input.predecessorId) return null;

  const tasks = await Task.find({
    ownerId,
    planId: plan._id,
    _id: { $in: [input.successorId, input.predecessorId] },
  })
    .select("_id")
    .lean();
  if (tasks.length !== 2) return null;
  if (await closesCycle(ownerId, plan._id, input.successorId, input.predecessorId)) return null;

  const existing = await TaskDependency.findOne({
    ownerId,
    planId: plan._id,
    successorId: input.successorId,
    predecessorId: input.predecessorId,
  });
  if (existing) return existing;

  try {
    return await TaskDependency.create({
      ownerId,
      planId: plan._id,
      successorId: input.successorId,
      predecessorId: input.predecessorId,
    });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    return TaskDependency.findOne({
      ownerId,
      planId: plan._id,
      successorId: input.successorId,
      predecessorId: input.predecessorId,
    });
  }
}

/** Drops one finish-to-start link between two tasks. */
export async function removeTaskDependency(ownerId: string, input: TaskDependencyInput) {
  await connectMongo();
  const plan = await editablePlan(ownerId, input.objectiveId);
  if (!plan) return null;

  return TaskDependency.findOneAndDelete({
    ownerId,
    planId: plan._id,
    successorId: input.successorId,
    predecessorId: input.predecessorId,
  });
}

/** Rewrites the order of top-level tasks in one stage. Subtasks stay with their parent. */
export async function reorderTasks(
  ownerId: string,
  objectiveId: string,
  stageId: string,
  taskIds: string[],
) {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(stageId)) return null;

  const stage = await Stage.findOne({ _id: stageId, ownerId, planId: plan._id }).select("_id");
  if (!stage) return null;

  const tasks = await Task.find({ ownerId, planId: plan._id, stageId: stage._id, parentId: null })
    .sort({ sortOrder: 1 })
    .select("_id")
    .lean();
  const existing = new Set(tasks.map((task) => String(task._id)));
  if (taskIds.length !== existing.size || new Set(taskIds).size !== taskIds.length) return null;
  if (!taskIds.every((id) => existing.has(id))) return null;

  const current = tasks.map((task) => String(task._id));
  await Promise.all(
    taskIds.map((id, index) =>
      Task.updateOne(
        { _id: id, ownerId, planId: plan._id, stageId: stage._id },
        { sortOrder: index },
      ),
    ),
  );
  if (current.join("|") !== taskIds.join("|")) {
    await recordHistory(ownerId, objectiveId, "PLAN_REPLANIFICADO");
  }
  return true;
}

/** Inserts a milestone on the road. afterId "start" puts it first; omitted appends it. */
export async function addMilestone(ownerId: string, input: MilestoneInput) {
  await connectMongo();
  const plan = await editablePlan(ownerId, input.objectiveId);
  if (!plan) return null;

  const items = await syncRoad(ownerId, plan._id);
  let index = items.length;
  if (input.afterId === "start") index = 0;
  else if (input.afterId) {
    const found = items.findIndex((item) => String(item._id) === input.afterId);
    if (found < 0) return null;
    index = found + 1;
  }

  const milestone = await Milestone.create({
    ownerId,
    planId: plan._id,
    name: input.name,
    status: "PENDIENTE",
    targetDate: parseDateOnly(input.targetDate),
  });
  const created = await PlanItem.create({
    ownerId,
    planId: plan._id,
    kind: "HITO",
    refId: milestone._id,
    sortOrder: index,
  });
  const sequence = [...items.map((item) => item._id)];
  sequence.splice(index, 0, created._id);
  await writeRoadOrder(ownerId, plan._id, sequence);
  await recordHistory(ownerId, input.objectiveId, "ALCANCE_SUMADO", milestone.name);
  return milestone;
}

/** Sets a milestone to pending, reached or cancelled. Progress stays on the tasks. */
export async function setMilestoneStatus(
  ownerId: string,
  objectiveId: string,
  milestoneId: string,
  status: MilestoneStatus,
) {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(milestoneId)) return null;

  const milestone = await Milestone.findOne({ _id: milestoneId, ownerId, planId: plan._id }).select("name status");
  if (!milestone || milestone.status === status) return milestone;

  const updated = await Milestone.findOneAndUpdate(
    { _id: milestoneId, ownerId, planId: plan._id },
    { status },
    { returnDocument: "after" },
  );
  if (updated && status === "ALCANZADO") {
    await recordHistory(ownerId, objectiveId, "HITO_ALCANZADO", milestone.name);
  }
  return updated;
}

/** Removes a milestone and its place on the road. */
export async function removeMilestone(ownerId: string, objectiveId: string, milestoneId: string) {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(milestoneId)) return null;

  const milestone = await Milestone.findOneAndDelete({ _id: milestoneId, ownerId, planId: plan._id });
  if (!milestone) return null;

  await PlanItem.deleteMany({ ownerId, planId: plan._id, kind: "HITO", refId: milestone._id });
  await recordHistory(ownerId, objectiveId, "ALCANCE_QUITADO", milestone.name);
  return milestone;
}

/** Rewrites the road order. Stages and milestones move together; tasks stay inside their stage. */
export async function reorderRoad(ownerId: string, objectiveId: string, itemIds: string[]) {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan) return null;

  const items = await syncRoad(ownerId, plan._id);
  const existing = new Set(items.map((item) => String(item._id)));
  if (itemIds.length !== existing.size || new Set(itemIds).size !== itemIds.length) return null;
  if (!itemIds.every((id) => existing.has(id))) return null;

  const current = items.map((item) => String(item._id));
  await writeRoadOrder(
    ownerId,
    plan._id,
    itemIds.map((id) => new mongoose.Types.ObjectId(id)),
  );
  if (current.join("|") !== itemIds.join("|")) {
    await recordHistory(ownerId, objectiveId, "PLAN_REPLANIFICADO");
  }
  return true;
}
