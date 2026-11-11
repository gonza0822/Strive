import type { MetricKind } from "@/lib/validators/metric";

export interface PlanMetricView {
  id: string;
  name: string;
  kind: MetricKind;
  unit: string | null;
  currentValue: number;
  targetValue: number;
  successCriterion: boolean;
}

/** True when the result has reached the value the person set. */
export function metricReached(metric: Pick<PlanMetricView, "kind" | "currentValue" | "targetValue">): boolean {
  if (metric.kind === "SI_NO") return metric.currentValue === metric.targetValue;
  return metric.currentValue >= metric.targetValue;
}

/** Shows a number the way it is read in Spanish, without trailing zeros. */
function formatNumber(value: number): string {
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(value);
}

/** The line under the name, such as “4 km de 10”. It is not the task percentage. */
export function formatMetricReading(metric: Pick<PlanMetricView, "kind" | "unit" | "currentValue" | "targetValue">): string {
  if (metric.kind === "SI_NO") {
    const now = metric.currentValue === 1 ? "Sí" : "No";
    const goal = metric.targetValue === 1 ? "Sí" : "No";
    return now === goal ? now : `${now} · el objetivo es ${goal}`;
  }
  const current = formatNumber(metric.currentValue);
  const target = formatNumber(metric.targetValue);
  if (metric.kind === "PORCENTAJE") return `${current}% de ${target}%`;
  if (metric.unit) return `${current} ${metric.unit} de ${target}`;
  return `${current} de ${target}`;
}
