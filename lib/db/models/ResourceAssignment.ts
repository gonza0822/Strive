import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { resourceTargets } from "@/lib/validators/resource";

const resourceAssignmentSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    resourceId: { type: Schema.Types.ObjectId, ref: "Resource", required: true },
    targetKind: { type: String, required: true, enum: resourceTargets },
    targetId: { type: Schema.Types.ObjectId, required: true },
  },
  { timestamps: true },
);

resourceAssignmentSchema.index({ resourceId: 1 }, { unique: true });
resourceAssignmentSchema.index({ planId: 1, targetId: 1 });

export type ResourceAssignmentDocument = InferSchemaType<typeof resourceAssignmentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ResourceAssignment =
  mongoose.models.ResourceAssignment ??
  mongoose.model("ResourceAssignment", resourceAssignmentSchema, "resource_assignments");
