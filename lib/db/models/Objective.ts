import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { objectivePriorities, objectiveStatuses } from "@/lib/validators/objective";

const objectiveSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    priority: { type: String, required: true, enum: objectivePriorities },
    startDate: { type: Date, default: null },
    targetDate: { type: Date, required: true },
    status: { type: String, required: true, enum: objectiveStatuses },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

objectiveSchema.index({ ownerId: 1, updatedAt: -1 });

export type ObjectiveDocument = InferSchemaType<typeof objectiveSchema> & {
  _id: mongoose.Types.ObjectId;
};

// Dev keeps the first compiled schema. Drop it so completedAt is stored.
if (process.env.NODE_ENV !== "production" && mongoose.models.Objective) {
  mongoose.deleteModel("Objective");
}

export const Objective =
  mongoose.models.Objective ?? mongoose.model("Objective", objectiveSchema, "objectives");
