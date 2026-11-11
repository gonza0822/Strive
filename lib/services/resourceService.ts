import mongoose from "mongoose";
import { connectMongo } from "@/lib/db/mongodb";
import { Resource } from "@/lib/db/models/Resource";
import { ResourceAssignment } from "@/lib/db/models/ResourceAssignment";
import { Objective } from "@/lib/db/models/Objective";
import { Plan } from "@/lib/db/models/Plan";
import { Stage } from "@/lib/db/models/Stage";
import { Task } from "@/lib/db/models/Task";
import type { ResourceInput, ResourceKind, ResourceStatus, ResourceTarget } from "@/lib/validators/resource";

export interface PlanResourceView {
  id: string;
  name: string;
  kind: ResourceKind;
  status: ResourceStatus;
  targetKind: ResourceTarget;
  targetId: string;
  targetName: string;
}

interface StoredResource {
  _id: mongoose.Types.ObjectId;
  name: string;
  kind: ResourceKind;
  status: ResourceStatus;
  createdAt?: Date;
}

interface StoredAssignment {
  resourceId: mongoose.Types.ObjectId;
  targetKind: ResourceTarget;
  targetId: mongoose.Types.ObjectId;
}

/** Plan edits stop while the objective is archived, cancelled or already closed. */
async function editablePlan(ownerId: string, objectiveId: string) {
  if (!mongoose.isValidObjectId(ownerId) || !mongoose.isValidObjectId(objectiveId)) return null;
  const objective = await Objective.findOne({ _id: objectiveId, ownerId }).select("status");
  if (!objective || objective.status === "ARCHIVADO" || objective.status === "COMPLETADO" || objective.status === "CANCELADO") return null;
  return Plan.findOne({ ownerId, objectiveId });
}

/** True when the chosen objective, stage or task belongs to this plan. */
async function targetBelongs(
  ownerId: string,
  planId: mongoose.Types.ObjectId,
  objectiveId: string,
  targetKind: ResourceTarget,
  targetId: string,
): Promise<boolean> {
  if (!mongoose.isValidObjectId(targetId)) return false;
  if (targetKind === "OBJETIVO") return targetId === objectiveId;
  if (targetKind === "ETAPA") {
    const stage = await Stage.findOne({ _id: targetId, ownerId, planId }).select("_id");
    return Boolean(stage);
  }
  const task = await Task.findOne({ _id: targetId, ownerId, planId }).select("_id");
  return Boolean(task);
}

/** Loads resources and where each one hangs. Names are filled in by the plan. */
export async function loadPlanResources(
  ownerId: string,
  planId: mongoose.Types.ObjectId,
): Promise<{ resources: StoredResource[]; assignments: StoredAssignment[] }> {
  const [resources, assignments] = await Promise.all([
    Resource.find({ ownerId, planId }).sort({ createdAt: 1 }).lean(),
    ResourceAssignment.find({ ownerId, planId }).lean(),
  ]);
  return {
    resources: resources.map((resource) => ({
      _id: resource._id,
      name: resource.name,
      kind: resource.kind as ResourceKind,
      status: resource.status as ResourceStatus,
      createdAt: "createdAt" in resource && resource.createdAt instanceof Date ? resource.createdAt : undefined,
    })),
    assignments: assignments.map((assignment) => ({
      resourceId: assignment.resourceId,
      targetKind: assignment.targetKind as ResourceTarget,
      targetId: assignment.targetId,
    })),
  };
}

/** Joins each resource with the name of the objective, stage or task it hangs from. */
export function presentPlanResources(
  loaded: { resources: StoredResource[]; assignments: StoredAssignment[] },
  objective: { id: string; name: string },
  stageNames: Map<string, string>,
  taskNames: Map<string, string>,
): PlanResourceView[] {
  const assignmentByResource = new Map(loaded.assignments.map((assignment) => [String(assignment.resourceId), assignment]));
  const views: PlanResourceView[] = [];
  for (const resource of loaded.resources) {
    const assignment = assignmentByResource.get(String(resource._id));
    if (!assignment) continue;
    const targetId = String(assignment.targetId);
    const targetName =
      assignment.targetKind === "OBJETIVO"
        ? assignment.targetId && targetId === objective.id
          ? objective.name
          : ""
        : assignment.targetKind === "ETAPA"
          ? stageNames.get(targetId)
          : taskNames.get(targetId);
    if (!targetName) continue;
    views.push({
      id: String(resource._id),
      name: resource.name,
      kind: resource.kind,
      status: resource.status,
      targetKind: assignment.targetKind,
      targetId,
      targetName,
    });
  }
  return views;
}

/** Adds a resource and hangs it from the objective, a stage or a task. */
export async function addResource(ownerId: string, input: ResourceInput): Promise<PlanResourceView | null> {
  await connectMongo();
  const plan = await editablePlan(ownerId, input.objectiveId);
  if (!plan) return null;
  const allowed = await targetBelongs(ownerId, plan._id, input.objectiveId, input.targetKind, input.targetId);
  if (!allowed) return null;

  const resource = await Resource.create({
    ownerId,
    planId: plan._id,
    name: input.name,
    kind: input.kind,
    status: "NECESARIO",
  });
  try {
    await ResourceAssignment.create({
      ownerId,
      planId: plan._id,
      resourceId: resource._id,
      targetKind: input.targetKind,
      targetId: input.targetId,
    });
  } catch (error) {
    await Resource.deleteOne({ _id: resource._id, ownerId });
    throw error;
  }

  const objective = await Objective.findOne({ _id: input.objectiveId, ownerId }).select("name");
  let targetName = objective?.name ?? "";
  if (input.targetKind === "ETAPA") {
    const stage = await Stage.findOne({ _id: input.targetId, ownerId, planId: plan._id }).select("name");
    targetName = stage?.name ?? "";
  } else if (input.targetKind === "TAREA") {
    const task = await Task.findOne({ _id: input.targetId, ownerId, planId: plan._id }).select("name");
    targetName = task?.name ?? "";
  }
  if (!targetName) return null;

  return {
    id: String(resource._id),
    name: resource.name,
    kind: input.kind,
    status: "NECESARIO",
    targetKind: input.targetKind,
    targetId: input.targetId,
    targetName,
  };
}

/** Changes only the status. The percentage of the plan stays on the tasks. */
export async function setResourceStatus(
  ownerId: string,
  objectiveId: string,
  resourceId: string,
  status: ResourceStatus,
): Promise<boolean> {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(resourceId)) return false;
  const updated = await Resource.findOneAndUpdate(
    { _id: resourceId, ownerId, planId: plan._id },
    { status },
    { returnDocument: "after" },
  );
  return Boolean(updated);
}

/** Removes a resource and the place it was hanging from. */
export async function removeResource(ownerId: string, objectiveId: string, resourceId: string): Promise<boolean> {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(resourceId)) return false;
  const removed = await Resource.findOneAndDelete({ _id: resourceId, ownerId, planId: plan._id });
  if (!removed) return false;
  await ResourceAssignment.deleteMany({ ownerId, planId: plan._id, resourceId: removed._id });
  return true;
}

/** Drops resources that were hanging from a stage or task that just disappeared. */
export async function dropResourceAssignments(
  ownerId: string,
  planId: mongoose.Types.ObjectId,
  targetIds: mongoose.Types.ObjectId[],
): Promise<void> {
  if (targetIds.length === 0) return;
  const assignments = await ResourceAssignment.find({
    ownerId,
    planId,
    targetId: { $in: targetIds },
  })
    .select("resourceId")
    .lean();
  if (assignments.length === 0) return;
  const resourceIds = assignments.map((assignment) => assignment.resourceId);
  await ResourceAssignment.deleteMany({ ownerId, planId, resourceId: { $in: resourceIds } });
  await Resource.deleteMany({ ownerId, planId, _id: { $in: resourceIds } });
}
