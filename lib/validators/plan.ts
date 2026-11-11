import { z } from "zod";

export const taskStatuses = ["PENDIENTE", "COMPLETADA"] as const;
export const milestoneStatuses = ["PENDIENTE", "ALCANZADO", "CANCELADO"] as const;
export const planItemKinds = ["ETAPA", "HITO"] as const;

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const itemName = z.string().trim().min(1).max(120);

export const stageInputSchema = z
  .object({
    objectiveId: objectId,
    name: itemName,
  })
  .strict();

export const taskInputSchema = z
  .object({
    objectiveId: objectId,
    stageId: objectId,
    parentId: objectId.optional(),
    name: itemName,
  })
  .strict();

export const taskWeightSchema = z
  .object({
    objectiveId: objectId,
    taskId: objectId,
    weight: z.coerce.number().int().min(1).max(999),
  })
  .strict();

export const taskStatusSchema = z
  .object({
    objectiveId: objectId,
    taskId: objectId,
    status: z.enum(taskStatuses),
  })
  .strict();

export const removeStageSchema = z
  .object({
    objectiveId: objectId,
    stageId: objectId,
  })
  .strict();

export const removeTaskSchema = z
  .object({
    objectiveId: objectId,
    taskId: objectId,
  })
  .strict();

export const reorderTasksSchema = z
  .object({
    objectiveId: objectId,
    stageId: objectId,
    taskIds: z.array(objectId).min(1).max(200),
  })
  .strict();

const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  });

export const milestoneInputSchema = z
  .object({
    objectiveId: objectId,
    name: itemName,
    targetDate: calendarDate,
    afterId: z.union([objectId, z.literal("start")]).optional(),
  })
  .strict();

export const milestoneStatusSchema = z
  .object({
    objectiveId: objectId,
    milestoneId: objectId,
    status: z.enum(milestoneStatuses),
  })
  .strict();

export const removeMilestoneSchema = z
  .object({
    objectiveId: objectId,
    milestoneId: objectId,
  })
  .strict();

export const taskDependencySchema = z
  .object({
    objectiveId: objectId,
    successorId: objectId,
    predecessorId: objectId,
  })
  .strict()
  .refine((value) => value.successorId !== value.predecessorId);

export const reorderRoadSchema = z
  .object({
    objectiveId: objectId,
    itemIds: z.array(objectId).min(1).max(200),
  })
  .strict();

export type StageInput = z.infer<typeof stageInputSchema>;
export type TaskInput = z.infer<typeof taskInputSchema>;
export type TaskStatus = (typeof taskStatuses)[number];
export type TaskStatusInput = z.infer<typeof taskStatusSchema>;
export type TaskWeightInput = z.infer<typeof taskWeightSchema>;
export type MilestoneInput = z.infer<typeof milestoneInputSchema>;
export type MilestoneStatus = (typeof milestoneStatuses)[number];
export type PlanItemKind = (typeof planItemKinds)[number];
export type TaskDependencyInput = z.infer<typeof taskDependencySchema>;
