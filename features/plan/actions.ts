"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { planContent } from "@/lib/content/plan";
import {
  addMilestone,
  addStage,
  addTaskDependency,
  addTask,
  removeMilestone,
  removeStage,
  removeTaskDependency,
  removeTask,
  reorderRoad,
  reorderTasks,
  setMilestoneStatus,
  setTaskStatus,
  setTaskWeight,
} from "@/lib/services/planService";
import { addResource, removeResource, setResourceStatus } from "@/lib/services/resourceService";
import type { PlanResourceView } from "@/lib/services/resourceService";
import { addMetric, removeMetric, setMetricSuccess, setMetricValue } from "@/lib/services/metricService";
import { addNote, removeNote, setNoteBody, type PlanNoteView } from "@/lib/services/noteService";
import type { PlanMetricView } from "@/lib/services/metricReading";
import {
  milestoneInputSchema,
  milestoneStatusSchema,
  removeMilestoneSchema,
  removeStageSchema,
  removeTaskSchema,
  reorderRoadSchema,
  reorderTasksSchema,
  stageInputSchema,
  taskDependencySchema,
  taskInputSchema,
  taskStatusSchema,
  taskWeightSchema,
} from "@/lib/validators/plan";
import { removeResourceSchema, resourceInputSchema, resourceStatusSchema } from "@/lib/validators/resource";
import { metricInputSchema, metricSuccessSchema, metricValueSchema, removeMetricSchema } from "@/lib/validators/metric";
import { noteBodySchema, noteInputSchema, removeNoteSchema } from "@/lib/validators/note";

export interface NameFormState {
  fieldError?: string;
  dateError?: string;
  formError?: string;
  savedAt?: number;
}

/** Reads a form field as a string. */
function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** Requires a signed-in user id. */
async function requireUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");
  return userId;
}

/** Refreshes the plan and the objective list after a change. */
function revalidatePlan(objectiveId: string) {
  revalidatePath(`/objetivos/${objectiveId}`);
  revalidatePath("/objetivos");
}

/** Maps a name failure to the product message. */
function nameError(code: string): string {
  return code === "too_big" ? planContent.validation.nameMax : planContent.validation.name;
}

/** Adds a stage at the end of the objective's plan. */
export async function addStageAction(
  _previous: NameFormState,
  formData: FormData,
): Promise<NameFormState> {
  const userId = await requireUserId();
  const parsed = stageInputSchema.safeParse({
    objectiveId: readField(formData, "objectiveId"),
    name: readField(formData, "name"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues.find((item) => item.path[0] === "name");
    return { fieldError: issue ? nameError(issue.code) : planContent.errors.save };
  }

  const stage = await addStage(userId, parsed.data);
  if (!stage) return { formError: planContent.errors.save };

  revalidatePlan(parsed.data.objectiveId);
  return { savedAt: Date.now() };
}

/** Adds a milestone on the road, after the chosen step or at the start. */
export async function addMilestoneAction(
  _previous: NameFormState,
  formData: FormData,
): Promise<NameFormState> {
  const userId = await requireUserId();
  const afterId = readField(formData, "afterId");
  const parsed = milestoneInputSchema.safeParse({
    objectiveId: readField(formData, "objectiveId"),
    name: readField(formData, "name"),
    targetDate: readField(formData, "targetDate"),
    ...(afterId && afterId !== "end" ? { afterId } : {}),
  });
  if (!parsed.success) {
    const nameIssue = parsed.error.issues.find((item) => item.path[0] === "name");
    const dateIssue = parsed.error.issues.find((item) => item.path[0] === "targetDate");
    if (!nameIssue && !dateIssue) return { formError: planContent.errors.save };
    return {
      fieldError: nameIssue ? nameError(nameIssue.code) : undefined,
      dateError: dateIssue ? planContent.validation.date : undefined,
    };
  }

  const milestone = await addMilestone(userId, parsed.data);
  if (!milestone) return { formError: planContent.errors.save };

  revalidatePlan(parsed.data.objectiveId);
  return { savedAt: Date.now() };
}

/** Adds a task at the end of a stage. */
export async function addTaskAction(
  _previous: NameFormState,
  formData: FormData,
): Promise<NameFormState> {
  const userId = await requireUserId();
  const parentId = readField(formData, "parentId");
  const parsed = taskInputSchema.safeParse({
    objectiveId: readField(formData, "objectiveId"),
    stageId: readField(formData, "stageId"),
    ...(parentId ? { parentId } : {}),
    name: readField(formData, "name"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues.find((item) => item.path[0] === "name");
    return { fieldError: issue ? nameError(issue.code) : planContent.errors.save };
  }

  const task = await addTask(userId, parsed.data);
  if (!task) return { formError: planContent.errors.save };

  revalidatePlan(parsed.data.objectiveId);
  return { savedAt: Date.now() };
}

/** Saves the weight of one leaf task. */
/** Stores a leaf weight. Returns false when the save is rejected. */
export async function setTaskWeightAction(
  objectiveId: string,
  taskId: string,
  weight: number,
): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = taskWeightSchema.safeParse({ objectiveId, taskId, weight });
  if (!parsed.success) return false;

  const updated = await setTaskWeight(
    userId,
    parsed.data.objectiveId,
    parsed.data.taskId,
    parsed.data.weight,
  );
  if (!updated) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Links two tasks so the second cannot be completed until the first is finished. */
export async function addTaskDependencyAction(
  objectiveId: string,
  successorId: string,
  predecessorId: string,
): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = taskDependencySchema.safeParse({ objectiveId, successorId, predecessorId });
  if (!parsed.success) return false;

  const saved = await addTaskDependency(userId, parsed.data);
  if (!saved) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Removes a finish-to-start link. Returns false when the save is rejected. */
export async function removeTaskDependencyAction(
  objectiveId: string,
  successorId: string,
  predecessorId: string,
): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = taskDependencySchema.safeParse({ objectiveId, successorId, predecessorId });
  if (!parsed.success) return false;

  const removed = await removeTaskDependency(userId, parsed.data);
  if (!removed) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Marks a task done or pending. Returns false when the save is rejected. */
export async function setTaskStatusAction(
  objectiveId: string,
  taskId: string,
  status: "PENDIENTE" | "COMPLETADA",
): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = taskStatusSchema.safeParse({ objectiveId, taskId, status });
  if (!parsed.success) return false;

  const updated = await setTaskStatus(
    userId,
    parsed.data.objectiveId,
    parsed.data.taskId,
    parsed.data.status,
  );
  if (!updated) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Removes a stage and the tasks inside it. Returns false when the save is rejected. */
export async function removeStageAction(objectiveId: string, stageId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = removeStageSchema.safeParse({ objectiveId, stageId });
  if (!parsed.success) return false;

  const removed = await removeStage(userId, parsed.data.objectiveId, parsed.data.stageId);
  if (!removed) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Saves a new order for the tasks of one stage. */
export async function reorderTasksAction(
  objectiveId: string,
  stageId: string,
  taskIds: string[],
): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = reorderTasksSchema.safeParse({ objectiveId, stageId, taskIds });
  if (!parsed.success) return false;

  const saved = await reorderTasks(
    userId,
    parsed.data.objectiveId,
    parsed.data.stageId,
    parsed.data.taskIds,
  );
  if (!saved) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Removes one task. Returns false when the save is rejected. */
export async function removeTaskAction(objectiveId: string, taskId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = removeTaskSchema.safeParse({ objectiveId, taskId });
  if (!parsed.success) return false;

  const removed = await removeTask(userId, parsed.data.objectiveId, parsed.data.taskId);
  if (!removed) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Marks a milestone reached, pending or cancelled. The objective percentage stays put. */
export async function setMilestoneStatusAction(
  objectiveId: string,
  milestoneId: string,
  status: "PENDIENTE" | "ALCANZADO" | "CANCELADO",
): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = milestoneStatusSchema.safeParse({ objectiveId, milestoneId, status });
  if (!parsed.success) return false;

  const updated = await setMilestoneStatus(
    userId,
    parsed.data.objectiveId,
    parsed.data.milestoneId,
    parsed.data.status,
  );
  if (!updated) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Removes one milestone. Returns false when the save is rejected. */
export async function removeMilestoneAction(objectiveId: string, milestoneId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = removeMilestoneSchema.safeParse({ objectiveId, milestoneId });
  if (!parsed.success) return false;

  const removed = await removeMilestone(userId, parsed.data.objectiveId, parsed.data.milestoneId);
  if (!removed) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Saves the order of stages and milestones on the road. */
export async function reorderRoadAction(objectiveId: string, itemIds: string[]): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = reorderRoadSchema.safeParse({ objectiveId, itemIds });
  if (!parsed.success) return false;

  const saved = await reorderRoad(userId, parsed.data.objectiveId, parsed.data.itemIds);
  if (!saved) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Adds something the plan needs. It is not a task and it does not move the percentage. */
export async function addResourceAction(input: {
  objectiveId: string;
  name: string;
  kind: string;
  targetKind: string;
  targetId: string;
}): Promise<PlanResourceView | null> {
  const userId = await requireUserId();
  const parsed = resourceInputSchema.safeParse(input);
  if (!parsed.success) return null;

  try {
    const created = await addResource(userId, parsed.data);
    if (!created) return null;
    revalidatePlan(parsed.data.objectiveId);
    return created;
  } catch {
    return null;
  }
}

/** Changes the status of a resource. The plan percentage stays on the tasks. */
export async function setResourceStatusAction(
  objectiveId: string,
  resourceId: string,
  status: string,
): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = resourceStatusSchema.safeParse({ objectiveId, resourceId, status });
  if (!parsed.success) return false;

  const saved = await setResourceStatus(userId, parsed.data.objectiveId, parsed.data.resourceId, parsed.data.status);
  if (!saved) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Removes a resource. Returns false when the save is rejected. */
export async function removeResourceAction(objectiveId: string, resourceId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = removeResourceSchema.safeParse({ objectiveId, resourceId });
  if (!parsed.success) return false;

  const removed = await removeResource(userId, parsed.data.objectiveId, parsed.data.resourceId);
  if (!removed) return false;

  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Adds a result. It is not a task and it does not move the percentage. */
export async function addMetricAction(input: {
  objectiveId: string;
  name: string;
  kind: string;
  unit?: string;
  currentValue: number;
  targetValue: number;
  successCriterion: boolean;
}): Promise<PlanMetricView | null> {
  const userId = await requireUserId();
  const parsed = metricInputSchema.safeParse(input);
  if (!parsed.success) return null;

  try {
    const created = await addMetric(userId, parsed.data);
    if (!created) return null;
    revalidatePlan(parsed.data.objectiveId);
    return created;
  } catch {
    return null;
  }
}

/** Changes the current value or the target of a result. */
export async function setMetricValueAction(
  objectiveId: string,
  metricId: string,
  field: "currentValue" | "targetValue",
  value: number,
): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = metricValueSchema.safeParse({ objectiveId, metricId, field, value });
  if (!parsed.success) return false;
  const saved = await setMetricValue(
    userId,
    parsed.data.objectiveId,
    parsed.data.metricId,
    parsed.data.field,
    parsed.data.value,
  );
  if (!saved) return false;
  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Marks whether closing waits for this result. */
export async function setMetricSuccessAction(
  objectiveId: string,
  metricId: string,
  successCriterion: boolean,
): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = metricSuccessSchema.safeParse({ objectiveId, metricId, successCriterion });
  if (!parsed.success) return false;
  const saved = await setMetricSuccess(
    userId,
    parsed.data.objectiveId,
    parsed.data.metricId,
    parsed.data.successCriterion,
  );
  if (!saved) return false;
  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Adds a note on the objective. It is not a task and it does not move the percentage. */
export async function addNoteAction(input: { objectiveId: string; body: string }): Promise<PlanNoteView | null> {
  const userId = await requireUserId();
  const parsed = noteInputSchema.safeParse(input);
  if (!parsed.success) return null;

  try {
    const created = await addNote(userId, parsed.data);
    if (!created) return null;
    revalidatePlan(parsed.data.objectiveId);
    return created;
  } catch {
    return null;
  }
}

/** Replaces the text of one note. */
export async function setNoteBodyAction(objectiveId: string, noteId: string, body: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = noteBodySchema.safeParse({ objectiveId, noteId, body });
  if (!parsed.success) return false;
  const saved = await setNoteBody(userId, parsed.data.objectiveId, parsed.data.noteId, parsed.data.body);
  if (!saved) return false;
  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Removes a note. Returns false when the save is rejected. */
export async function removeNoteAction(objectiveId: string, noteId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = removeNoteSchema.safeParse({ objectiveId, noteId });
  if (!parsed.success) return false;
  const removed = await removeNote(userId, parsed.data.objectiveId, parsed.data.noteId);
  if (!removed) return false;
  revalidatePlan(parsed.data.objectiveId);
  return true;
}

/** Removes a result. Returns false when the save is rejected. */
export async function removeMetricAction(objectiveId: string, metricId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = removeMetricSchema.safeParse({ objectiveId, metricId });
  if (!parsed.success) return false;
  const removed = await removeMetric(userId, parsed.data.objectiveId, parsed.data.metricId);
  if (!removed) return false;
  revalidatePlan(parsed.data.objectiveId);
  return true;
}
