import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { resourceKinds, resourceStatuses } from "@/lib/validators/resource";

const resourceSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    kind: { type: String, required: true, enum: resourceKinds },
    status: { type: String, required: true, enum: resourceStatuses, default: "NECESARIO" },
  },
  { timestamps: true },
);

export type ResourceDocument = InferSchemaType<typeof resourceSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Resource =
  mongoose.models.Resource ?? mongoose.model("Resource", resourceSchema, "resources");
