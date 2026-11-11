import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const body = z.string().trim().min(1).max(2000);

export const noteInputSchema = z
  .object({
    objectiveId: objectId,
    body,
  })
  .strict();

export const noteBodySchema = z
  .object({
    objectiveId: objectId,
    noteId: objectId,
    body,
  })
  .strict();

export const removeNoteSchema = z
  .object({
    objectiveId: objectId,
    noteId: objectId,
  })
  .strict();

export type NoteInput = z.infer<typeof noteInputSchema>;
