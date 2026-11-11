import { z } from "zod";

export const resourceKinds = [
  "DINERO",
  "HERRAMIENTA",
  "PERSONA",
  "SOFTWARE",
  "HARDWARE",
  "CONOCIMIENTO",
  "DOCUMENTACION",
  "TIEMPO",
  "ESPACIO",
  "OTRO",
] as const;

export const resourceStatuses = [
  "NECESARIO",
  "DISPONIBLE",
  "PENDIENTE",
  "CONSEGUIDO",
  "BLOQUEADO",
  "NO_NECESARIO",
] as const;

export const resourceTargets = ["OBJETIVO", "ETAPA", "TAREA"] as const;

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

export const resourceInputSchema = z
  .object({
    objectiveId: objectId,
    name: z.string().trim().min(1).max(120),
    kind: z.enum(resourceKinds),
    targetKind: z.enum(resourceTargets),
    targetId: objectId,
  })
  .strict();

export const resourceStatusSchema = z
  .object({
    objectiveId: objectId,
    resourceId: objectId,
    status: z.enum(resourceStatuses),
  })
  .strict();

export const removeResourceSchema = z
  .object({
    objectiveId: objectId,
    resourceId: objectId,
  })
  .strict();

export type ResourceKind = (typeof resourceKinds)[number];
export type ResourceStatus = (typeof resourceStatuses)[number];
export type ResourceTarget = (typeof resourceTargets)[number];
export type ResourceInput = z.infer<typeof resourceInputSchema>;
