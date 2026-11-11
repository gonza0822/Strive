import mongoose, { Schema, type InferSchemaType } from "mongoose";

const taskDependencySchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    predecessorId: { type: Schema.Types.ObjectId, ref: "Task", required: true },
    successorId: { type: Schema.Types.ObjectId, ref: "Task", required: true },
  },
  { timestamps: true },
);

taskDependencySchema.index({ planId: 1, successorId: 1, predecessorId: 1 }, { unique: true });
taskDependencySchema.index({ predecessorId: 1 });

export type TaskDependencyDocument = InferSchemaType<typeof taskDependencySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const TaskDependency =
  mongoose.models.TaskDependency ??
  mongoose.model("TaskDependency", taskDependencySchema, "task_dependencies");
