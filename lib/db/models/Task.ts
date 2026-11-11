import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { taskStatuses } from "@/lib/validators/plan";

const taskSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    stageId: { type: Schema.Types.ObjectId, ref: "Stage", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    parentId: { type: Schema.Types.ObjectId, ref: "Task", default: null, index: true },
    weight: { type: Number, required: true, default: 1, min: 1, max: 999 },
    status: { type: String, required: true, enum: taskStatuses, default: "PENDIENTE" },
    sortOrder: { type: Number, required: true },
  },
  { timestamps: true },
);

taskSchema.index({ stageId: 1, sortOrder: 1 });

export type TaskDocument = InferSchemaType<typeof taskSchema> & {
  _id: mongoose.Types.ObjectId;
};

// Dev keeps the first compiled schema. Drop it so parentId and weight are stored.
if (process.env.NODE_ENV !== "production" && mongoose.models.Task) {
  mongoose.deleteModel("Task");
}

export const Task = mongoose.models.Task ?? mongoose.model("Task", taskSchema, "tasks");
