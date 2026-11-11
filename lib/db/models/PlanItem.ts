import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { planItemKinds } from "@/lib/validators/plan";

const planItemSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    kind: { type: String, required: true, enum: planItemKinds },
    refId: { type: Schema.Types.ObjectId, required: true },
    sortOrder: { type: Number, required: true },
  },
  { timestamps: true },
);

planItemSchema.index({ planId: 1, sortOrder: 1 });
planItemSchema.index({ planId: 1, kind: 1, refId: 1 }, { unique: true });

export type PlanItemDocument = InferSchemaType<typeof planItemSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PlanItem =
  mongoose.models.PlanItem ?? mongoose.model("PlanItem", planItemSchema, "plan_items");
