import { objectiveContent } from "@/lib/content/objectives";
import type { ObjectiveStatus } from "@/lib/validators/objective";

const statusTone: Record<ObjectiveStatus, string> = {
  BORRADOR: "bg-status-draft text-status-draft-fg",
  ACTIVO: "bg-status-active text-status-active-fg",
  PAUSADO: "bg-status-paused text-status-paused-fg",
  COMPLETADO: "bg-status-done text-status-done-fg",
  CANCELADO: "bg-status-canceled text-status-canceled-fg",
  ARCHIVADO: "bg-status-archived text-status-archived-fg",
};

/** A closed objective with work still open reads as closed, not completed. */
export function objectiveStatusLabel(status: ObjectiveStatus, finished: boolean): string {
  if (status === "COMPLETADO" && !finished) return objectiveContent.closedStatus;
  return objectiveContent.statuses[status];
}

/** Pill colors. Partial close uses the quiet archived tone so it does not look finished. */
export function objectiveStatusTone(status: ObjectiveStatus, finished: boolean): string {
  if (status === "COMPLETADO" && !finished) return statusTone.ARCHIVADO;
  return statusTone[status];
}
