import mongoose from "mongoose";
import { connectMongo } from "@/lib/db/mongodb";
import { Note } from "@/lib/db/models/Note";
import { Objective } from "@/lib/db/models/Objective";
import { Plan } from "@/lib/db/models/Plan";
import type { NoteInput } from "@/lib/validators/note";

export interface PlanNoteView {
  id: string;
  body: string;
}

/** Plan edits stop while the objective is archived, cancelled or already closed. */
async function editablePlan(ownerId: string, objectiveId: string) {
  if (!mongoose.isValidObjectId(ownerId) || !mongoose.isValidObjectId(objectiveId)) return null;
  const objective = await Objective.findOne({ _id: objectiveId, ownerId }).select("status");
  if (!objective || objective.status === "ARCHIVADO" || objective.status === "COMPLETADO" || objective.status === "CANCELADO") return null;
  return Plan.findOne({ ownerId, objectiveId });
}

/** Maps a stored note into the text the objective shows. */
function toView(note: { _id: mongoose.Types.ObjectId; body: string }): PlanNoteView {
  return { id: String(note._id), body: note.body };
}

/** Loads the objective's notes. They never enter the task percentage. */
export async function loadPlanNotes(ownerId: string, planId: mongoose.Types.ObjectId): Promise<PlanNoteView[]> {
  const notes = await Note.find({ ownerId, planId }).sort({ createdAt: 1 }).lean();
  return notes.map((note) => toView(note));
}

/** Adds a note on the objective. It is not a task. */
export async function addNote(ownerId: string, input: NoteInput): Promise<PlanNoteView | null> {
  await connectMongo();
  const plan = await editablePlan(ownerId, input.objectiveId);
  if (!plan) return null;
  const note = await Note.create({
    ownerId,
    planId: plan._id,
    body: input.body,
  });
  return toView(note);
}

/** Replaces the text of one note. The task percentage stays where it is. */
export async function setNoteBody(
  ownerId: string,
  objectiveId: string,
  noteId: string,
  body: string,
): Promise<boolean> {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(noteId)) return false;
  const updated = await Note.findOneAndUpdate(
    { _id: noteId, ownerId, planId: plan._id },
    { body },
    { returnDocument: "after" },
  );
  return Boolean(updated);
}

/** Removes a note. Tasks and their percentage stay as they were. */
export async function removeNote(ownerId: string, objectiveId: string, noteId: string): Promise<boolean> {
  await connectMongo();
  const plan = await editablePlan(ownerId, objectiveId);
  if (!plan || !mongoose.isValidObjectId(noteId)) return false;
  const removed = await Note.findOneAndDelete({ _id: noteId, ownerId, planId: plan._id });
  return Boolean(removed);
}
