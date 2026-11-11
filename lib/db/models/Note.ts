import mongoose, { Schema, type InferSchemaType } from "mongoose";

const noteSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true },
);

export type NoteDocument = InferSchemaType<typeof noteSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Note = mongoose.models.Note ?? mongoose.model("Note", noteSchema, "notes");
