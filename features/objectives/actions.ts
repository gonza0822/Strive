"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ZodError } from "zod";
import { auth } from "@/auth";
import { objectiveContent } from "@/lib/content/objectives";
import {
  archiveObjective,
  completeObjective,
  createObjective,
  reactivateObjective,
  reopenObjective,
  resumeObjective,
  updateObjective,
} from "@/lib/services/objectiveService";
import { objectiveIdSchema, objectiveSchema } from "@/lib/validators/objective";

export interface ObjectiveFormState {
  fieldErrors?: Partial<
    Record<
      "name" | "description" | "categoryId" | "priority" | "startDate" | "targetDate" | "status",
      string
    >
  >;
  formError?: string;
}

/** Reads a form field as a string. */
function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** Maps a Zod issue to product copy for that field. */
function messageFor(path: string, code: string, rawMessage: string): string {
  if (rawMessage === "date-order") return objectiveContent.validation.dateOrder;
  if (path === "name") {
    return code === "too_big"
      ? objectiveContent.validation.nameMax
      : objectiveContent.validation.required;
  }
  if (path === "description") return objectiveContent.validation.descriptionMax;
  if (path === "categoryId") return objectiveContent.validation.category;
  if (path === "priority") return objectiveContent.validation.priority;
  if (path === "status") return objectiveContent.validation.status;
  if (path === "startDate" || path === "targetDate") {
    return path === "targetDate" && code === "too_small"
      ? objectiveContent.validation.required
      : objectiveContent.validation.date;
  }
  return objectiveContent.errors.save;
}

/** Turns schema failures into field messages. */
function fieldErrorsFromZod(error: ZodError): ObjectiveFormState["fieldErrors"] {
  const fieldErrors: NonNullable<ObjectiveFormState["fieldErrors"]> = {};
  for (const issue of error.issues) {
    const path = String(issue.path[0] ?? "");
    if (path === "name" || path === "description" || path === "categoryId" || path === "priority" || path === "startDate" || path === "targetDate" || path === "status") {
      if (!fieldErrors[path]) {
        fieldErrors[path] = messageFor(path, issue.code, issue.message);
      }
    }
  }
  return fieldErrors;
}

/** Requires a signed-in user id. */
async function requireUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/login");
  }
  return userId;
}

/** Creates or updates an objective from the form. */
export async function saveObjectiveAction(
  _previous: ObjectiveFormState,
  formData: FormData,
): Promise<ObjectiveFormState> {
  const userId = await requireUserId();
  const objectiveId = readField(formData, "id");
  const parsed = objectiveSchema.safeParse({
    name: readField(formData, "name"),
    description: readField(formData, "description"),
    categoryId: readField(formData, "categoryId"),
    priority: readField(formData, "priority"),
    startDate: readField(formData, "startDate"),
    targetDate: readField(formData, "targetDate"),
    status: readField(formData, "status"),
  });

  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFromZod(parsed.error) };
  }

  try {
    if (objectiveId) {
      const updated = await updateObjective(userId, objectiveId, parsed.data);
      if (!updated) return { formError: objectiveContent.errors.save };
    } else {
      await createObjective(userId, parsed.data);
    }
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_CATEGORY") {
      return { fieldErrors: { categoryId: objectiveContent.validation.category } };
    }
    return { formError: objectiveContent.errors.save };
  }

  revalidatePath("/objetivos");
  redirect("/objetivos");
}

/** Closes the objective. Returns false when the save is rejected. */
export async function completeObjectiveAction(objectiveId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = objectiveIdSchema.safeParse({ objectiveId });
  if (!parsed.success) return false;

  const updated = await completeObjective(userId, parsed.data.objectiveId);
  if (!updated) return false;

  revalidatePath("/objetivos");
  revalidatePath(`/objetivos/${parsed.data.objectiveId}`);
  return true;
}

/** Reopens a closed objective. Returns false when the save is rejected. */
export async function reopenObjectiveAction(objectiveId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = objectiveIdSchema.safeParse({ objectiveId });
  if (!parsed.success) return false;

  const updated = await reopenObjective(userId, parsed.data.objectiveId);
  if (!updated) return false;

  revalidatePath("/objetivos");
  revalidatePath(`/objetivos/${parsed.data.objectiveId}`);
  return true;
}

/** Archives an objective owned by the signed-in user. Returns false when it cannot. */
export async function archiveObjectiveAction(objectiveId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = objectiveIdSchema.safeParse({ objectiveId });
  if (!parsed.success) return false;

  const updated = await archiveObjective(userId, parsed.data.objectiveId);
  if (!updated) return false;

  revalidatePath("/objetivos");
  revalidatePath(`/objetivos/${parsed.data.objectiveId}`);
  return true;
}

/** Restores an archived objective so its plan can be edited again. */
export async function reactivateObjectiveAction(objectiveId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = objectiveIdSchema.safeParse({ objectiveId });
  if (!parsed.success) return false;

  const updated = await reactivateObjective(userId, parsed.data.objectiveId);
  if (!updated) return false;

  revalidatePath("/objetivos");
  revalidatePath(`/objetivos/${parsed.data.objectiveId}`);
  return true;
}

/** Puts a cancelled objective back in progress. Returns false when it cannot. */
export async function resumeObjectiveAction(objectiveId: string): Promise<boolean> {
  const userId = await requireUserId();
  const parsed = objectiveIdSchema.safeParse({ objectiveId });
  if (!parsed.success) return false;

  const updated = await resumeObjective(userId, parsed.data.objectiveId);
  if (!updated) return false;

  revalidatePath("/objetivos");
  revalidatePath(`/objetivos/${parsed.data.objectiveId}`);
  return true;
}
