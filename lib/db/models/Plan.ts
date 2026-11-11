import mongoose, { Schema, type InferSchemaType } from "mongoose";

const planSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    objectiveId: { type: Schema.Types.ObjectId, ref: "Objective", required: true },
  },
  { timestamps: true },
);

planSchema.index({ objectiveId: 1 }, { unique: true });

export type PlanDocument = InferSchemaType<typeof planSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Plan = mongoose.models.Plan ?? mongoose.model("Plan", planSchema, "plans");
