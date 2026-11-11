import mongoose, { Schema, type InferSchemaType } from "mongoose";
import { metricKinds } from "@/lib/validators/metric";

const metricSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    kind: { type: String, required: true, enum: metricKinds },
    unit: { type: String, default: null, maxlength: 16 },
    currentValue: { type: Number, required: true },
    targetValue: { type: Number, required: true },
    successCriterion: { type: Boolean, required: true, default: false },
  },
  { timestamps: true },
);

export type MetricDocument = InferSchemaType<typeof metricSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Metric = mongoose.models.Metric ?? mongoose.model("Metric", metricSchema, "metrics");
