import { planContent } from "@/lib/content/plan";
import type { HistoryKind } from "@/lib/validators/history";

export interface PlanHistoryItem {
  id: string;
  kind: HistoryKind;
  subject: string;
  at: string;
}

/** Turns a stored change into the sentence shown on the objective. */
export function formatHistoryLine(item: Pick<PlanHistoryItem, "kind" | "subject">): string {
  return planContent.historyLines[item.kind].replace("{subject}", item.subject);
}
