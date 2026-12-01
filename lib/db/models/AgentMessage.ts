import mongoose, { Schema, type InferSchemaType } from "mongoose";

const agentMessageSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    objectiveId: { type: Schema.Types.ObjectId, ref: "Objective", required: true },
    role: { type: String, required: true, enum: ["user", "assistant"] },
    body: { type: String, required: true, trim: true, maxlength: 800 },
    proposal: {
      type: new Schema(
        {
          stages: {
            type: [
              new Schema(
                {
                  name: { type: String, required: true, maxlength: 120 },
                  beforeStageName: { type: String, maxlength: 120 },
                  beforeMilestoneName: { type: String, maxlength: 120 },
                  tasksOnly: { type: Boolean },
                  tasks: {
                    type: [new Schema({ name: { type: String, required: true, maxlength: 120 } }, { _id: false })],
                    default: [],
                  },
                },
                { _id: false },
              ),
            ],
            default: [],
          },
          milestones: {
            type: [
              new Schema(
                {
                  name: { type: String, required: true, maxlength: 120 },
                  afterStageName: { type: String, maxlength: 120 },
                },
                { _id: false },
              ),
            ],
            default: [],
          },
          metrics: {
            type: [
              new Schema(
                {
                  name: { type: String, required: true, maxlength: 120 },
                  kind: { type: String, required: true, maxlength: 20 },
                  unit: { type: String, maxlength: 16 },
                  currentValue: { type: Number, required: true },
                  targetValue: { type: Number, required: true },
                  successCriterion: { type: Boolean, required: true, default: false },
                },
                { _id: false },
              ),
            ],
            default: [],
          },
          resources: {
            type: [
              new Schema(
                {
                  name: { type: String, required: true, maxlength: 120 },
                  kind: { type: String, required: true, maxlength: 20 },
                  place: { type: String, required: true, maxlength: 10 },
                  placeName: { type: String, maxlength: 120 },
                },
                { _id: false },
              ),
            ],
            default: [],
          },
        },
        { _id: false },
      ),
      default: undefined,
    },
    proposalState: {
      type: String,
      required: true,
      enum: ["none", "pending", "accepted", "rejected"],
      default: "none",
    },
  },
  { timestamps: true },
);

agentMessageSchema.index({ ownerId: 1, objectiveId: 1, createdAt: 1 });

export type AgentMessageDocument = InferSchemaType<typeof agentMessageSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AgentMessage =
  mongoose.models.AgentMessage ?? mongoose.model("AgentMessage", agentMessageSchema, "agent_messages");
