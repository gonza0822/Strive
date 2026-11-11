import { z } from "zod";

export const metricKinds = [
  "NUMERICA",
  "PORCENTAJE",
  "SI_NO",
  "CANTIDAD",
  "TIEMPO",
  "DINERO",
  "PERSONALIZADA",
] as const;

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const reading = z.number().finite().min(-1_000_000_000).max(1_000_000_000);

export const metricInputSchema = z
  .object({
    objectiveId: objectId,
    name: z.string().trim().min(1).max(120),
    kind: z.enum(metricKinds),
    unit: z.string().trim().max(16).optional(),
    currentValue: reading,
    targetValue: reading,
    successCriterion: z.boolean(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.kind === "SI_NO") {
      if (value.currentValue !== 0 && value.currentValue !== 1) {
        context.addIssue({ code: "custom", path: ["currentValue"], message: "choice" });
      }
      if (value.targetValue !== 0 && value.targetValue !== 1) {
        context.addIssue({ code: "custom", path: ["targetValue"], message: "choice" });
      }
    }
    if (value.kind === "PORCENTAJE") {
      if (value.currentValue < 0 || value.currentValue > 100) {
        context.addIssue({ code: "custom", path: ["currentValue"], message: "percent" });
      }
      if (value.targetValue < 0 || value.targetValue > 100) {
        context.addIssue({ code: "custom", path: ["targetValue"], message: "percent" });
      }
    }
  });

export const metricValueSchema = z
  .object({
    objectiveId: objectId,
    metricId: objectId,
    field: z.enum(["currentValue", "targetValue"]),
    value: reading,
  })
  .strict();

export const metricSuccessSchema = z
  .object({
    objectiveId: objectId,
    metricId: objectId,
    successCriterion: z.boolean(),
  })
  .strict();

export const removeMetricSchema = z
  .object({
    objectiveId: objectId,
    metricId: objectId,
  })
  .strict();

export type MetricKind = (typeof metricKinds)[number];
export type MetricInput = z.infer<typeof metricInputSchema>;
