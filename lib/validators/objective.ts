import { z } from "zod";

export const objectivePriorities = ["BAJA", "MEDIA", "ALTA"] as const;
export const objectiveStatuses = [
  "BORRADOR",
  "ACTIVO",
  "PAUSADO",
  "COMPLETADO",
  "CANCELADO",
  "ARCHIVADO",
] as const;

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const objectId = z.string().regex(/^[a-f\d]{24}$/i);

export const objectiveIdSchema = z.object({ objectiveId: objectId }).strict();

export const objectiveSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000),
    categoryId: z.string().regex(/^[a-f\d]{24}$/i),
    priority: z.enum(objectivePriorities),
    startDate: z.union([dateOnly, z.literal("")]),
    targetDate: dateOnly,
    status: z.enum(objectiveStatuses),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.startDate && value.startDate > value.targetDate) {
      context.addIssue({
        code: "custom",
        path: ["targetDate"],
        message: "date-order",
      });
    }
  });

export type ObjectiveInput = z.infer<typeof objectiveSchema>;
export type ObjectivePriority = (typeof objectivePriorities)[number];
export type ObjectiveStatus = (typeof objectiveStatuses)[number];
