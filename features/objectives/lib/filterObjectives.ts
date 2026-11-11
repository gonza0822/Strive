import type { ObjectiveListItem } from "@/lib/services/objectiveService";
import type { ObjectiveStatus } from "@/lib/validators/objective";

export interface ObjectiveListFilters {
  query: string;
  status: ObjectiveStatus | "";
  category: string;
  targetFrom: string;
  targetTo: string;
}

/** Lowercase, trimmed, without accents, so "cumple" matches "cumpleaños". */
function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

/** True when the target-date range is backwards. */
export function targetRangeIsInvalid(targetFrom: string, targetTo: string): boolean {
  return Boolean(targetFrom && targetTo && targetFrom > targetTo);
}

/** Keeps objectives that match the name, status, category and target-date range. */
export function filterObjectives(
  objectives: ObjectiveListItem[],
  filters: ObjectiveListFilters,
): ObjectiveListItem[] {
  const query = normalize(filters.query);
  const skipDates = targetRangeIsInvalid(filters.targetFrom, filters.targetTo);

  return objectives.filter((objective) => {
    if (query && !normalize(objective.name).includes(query)) return false;
    if (filters.status && objective.status !== filters.status) return false;
    if (filters.category && objective.categoryName !== filters.category) return false;
    if (!skipDates && filters.targetFrom && objective.targetDate < filters.targetFrom) return false;
    if (!skipDates && filters.targetTo && objective.targetDate > filters.targetTo) return false;
    return true;
  });
}
