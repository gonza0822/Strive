import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { healthBands } from "@/lib/services/planHealth";

const planEvaluationSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    objectiveId: { type: Schema.Types.ObjectId, ref: "Objective", required: true, index: true },
    health: { type: String, required: true, enum: healthBands },
    progressPercent: { type: Number, required: true },
    expectedPercent: { type: Number, default: null },
    deviation: { type: Number, default: null },
    overdueMilestones: { type: Number, required: true, default: 0 },
    overdueTasks: { type: Number, required: true, default: 0 },
    estimatedDate: { type: Date, default: null },
    reason: { type: String, required: true },
    frozen: { type: Boolean, required: true, default: false },
  },
  { timestamps: true },
);

planEvaluationSchema.index({ planId: 1, createdAt: -1 });

export type PlanEvaluationDocument = InferSchemaType<typeof planEvaluationSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PlanEvaluation =
  mongoose.models.PlanEvaluation ??
  mongoose.model("PlanEvaluation", planEvaluationSchema, "plan_evaluations");
