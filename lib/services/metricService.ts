import mongoose from "mongoose";
import { connectMongo } from "@/lib/db/mongodb";
import { Metric } from "@/lib/db/models/Metric";
import { Objective } from "@/lib/db/models/Objective";
import { Plan } from "@/lib/db/models/Plan";
import type { PlanMetricView } from "@/lib/services/metricReading";
import type { MetricInput, MetricKind } from "@/lib/validators/metric";

/** Plan edits stop while the objective is archived, cancelled or already closed. */
async function editablePlan(ownerId: string, objectiveId: string) {
  if (!mongoose.isValidObjectId(ownerId) || !mongoose.isValidObjectId(objectiveId)) return null;
  const objective = await Objective.findOne({ _id: objectiveId, ownerId }).select("status");
  if (!objective || objective.status === "ARCHIVADO" || objective.status === "COMPLETADO" || objective.status === "CANCELADO") return null;
  return Plan.findOne({ ownerId, objectiveId });
}

/** Percent and yes/no do not keep a free unit. The rest keep a short label such as km. */
function storedUnit(kind: MetricKind, unit: string | undefined): string | null {
  if (kind === "SI_NO" || kind === "PORCENTAJE") return null;
  const trimmed = unit?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

/** Maps a stored metric into the line the objective shows. */
function toView(metric: {
  _id: mongoose.Types.ObjectId;
  name: string;
  kind: string;
  unit?: string | null;
  currentValue: number;
  targetValue: number;
  successCriterion: boolean;
}): PlanMetricView {
  return {
    id: String(metric._id),
    name: metric.name,
    kind: metric.kind as MetricKind,
    unit: metric.unit ?? null,
    currentValue: metric.currentValue,
    targetValue: metric.targetValue,
    successCriterion: metric.successCriterion,
  };
}

/** Loads the objective's results. They never enter the task percentage. */
export async function loadPlanMetrics(ownerId: string, planId: mongoose.Types.ObjectId): Promise<PlanMetricView[]> {
  const metrics = await Metric.find({ ownerId, planId }).sort({ createdAt: 1 }).lean();
  return metrics.map((metric) => toView(metric));
}

/** Adds a result with its current value, its target and whether closing waits for it. */
export async function addMetric(ownerId: string, input: MetricInput): Promise<PlanMetricView | null> {
  await connectMongo();
  const plan = await editablePlan(ownerId, input.objectiveId);
  if (!plan) return null;

  const metric = await Metric.create({
    ownerId,
    planId: plan._id,
    name: input.name,
    kind: input.kind,
    unit: storedUnit(input.kind, input.unit),
    currentValue: input.currentValue,
    targetValue: input.targetValue,
    successCriterion: input.successCriterion,
  });
  return toView(metric);
}

/** Changes the current value or the target. The task percentage stays where it is. */
export async function setMetricValue(
  ownerId: string,
  objectiveId: string,
  metricId: string,
  field: "currentValue" | "targetValue",
  value: number,
): Promise<boolean> {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(metricId)) return false;
  const metric = await Metric.findOne({ _id: metricId, ownerId, planId: plan._id }).select("kind");
  if (!metric) return false;
  if (metric.kind === "SI_NO" && value !== 0 && value !== 1) return false;
  if (metric.kind === "PORCENTAJE" && (value < 0 || value > 100)) return false;
  const updated = await Metric.findOneAndUpdate(
    { _id: metricId, ownerId, planId: plan._id },
    { [field]: value },
    { returnDocument: "after" },
  );
  return Boolean(updated);
}

/** Marks whether this result has to be reached before the plan looks ready to close. */
export async function setMetricSuccess(
  ownerId: string,
  objectiveId: string,
  metricId: string,
  successCriterion: boolean,
): Promise<boolean> {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(metricId)) return false;
  const updated = await Metric.findOneAndUpdate(
    { _id: metricId, ownerId, planId: plan._id },
    { successCriterion },
    { returnDocument: "after" },
  );
  return Boolean(updated);
}

/** Removes a result. Tasks and their percentage stay as they were. */
export async function removeMetric(ownerId: string, objectiveId: string, metricId: string): Promise<boolean> {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(metricId)) return false;
  const removed = await Metric.findOneAndDelete({ _id: metricId, ownerId, planId: plan._id });
  return Boolean(removed);
}
