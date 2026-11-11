import mongoose, { Schema, type InferSchemaType } from "mongoose";

const stageSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    sortOrder: { type: Number, required: true },
  },
  { timestamps: true },
);

stageSchema.index({ planId: 1, sortOrder: 1 });

export type StageDocument = InferSchemaType<typeof stageSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Stage = mongoose.models.Stage ?? mongoose.model("Stage", stageSchema, "stages");
