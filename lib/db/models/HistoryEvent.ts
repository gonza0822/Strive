import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { historyKinds } from "@/lib/validators/history";

const historyEventSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    objectiveId: { type: Schema.Types.ObjectId, ref: "Objective", required: true, index: true },
    kind: { type: String, required: true, enum: historyKinds },
    subject: { type: String, default: "", trim: true, maxlength: 120 },
  },
  { timestamps: true },
);

historyEventSchema.index({ ownerId: 1, objectiveId: 1, createdAt: -1 });

export type HistoryEventDocument = InferSchemaType<typeof historyEventSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const HistoryEvent =
  mongoose.models.HistoryEvent ?? mongoose.model("HistoryEvent", historyEventSchema, "history_events");
