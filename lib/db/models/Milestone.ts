import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { milestoneStatuses } from "@/lib/validators/plan";

const milestoneSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    status: { type: String, required: true, enum: milestoneStatuses, default: "PENDIENTE" },
    targetDate: { type: Date, default: null },
  },
  { timestamps: true },
);

export type MilestoneDocument = InferSchemaType<typeof milestoneSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Milestone =
  mongoose.models.Milestone ?? mongoose.model("Milestone", milestoneSchema, "milestones");
