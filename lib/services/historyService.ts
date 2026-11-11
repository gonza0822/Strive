import mongoose from "mongoose";
import { connectMongo } from "@/lib/db/mongodb";
import { HistoryEvent } from "@/lib/db/models/HistoryEvent";
import type { PlanHistoryItem } from "@/lib/services/historyReading";
import type { HistoryKind } from "@/lib/validators/history";

/** Writes one plan change. A failure here must not undo the change itself. */
export async function recordHistory(
  ownerId: string,
  objectiveId: string,
  kind: HistoryKind,
  subject = "",
): Promise<void> {
  try {
    if (!mongoose.isValidObjectId(ownerId) || !mongoose.isValidObjectId(objectiveId)) return;
    await connectMongo();
    await HistoryEvent.create({
      ownerId,
      objectiveId,
      kind,
      subject: subject.slice(0, 120),
    });
  } catch {
    return;
  }
}

/** Loads the newest plan changes. They never enter the task percentage. */
export async function loadPlanHistory(ownerId: string, objectiveId: string): Promise<PlanHistoryItem[]> {
  if (!mongoose.isValidObjectId(ownerId) || !mongoose.isValidObjectId(objectiveId)) return [];
  const events = await HistoryEvent.find({ ownerId, objectiveId }).sort({ createdAt: -1 }).lean();
  return events.map((event) => ({
    id: String(event._id),
    kind: event.kind,
    subject: event.subject ?? "",
    at: event.createdAt instanceof Date ? event.createdAt.toISOString() : new Date().toISOString(),
  }));
}
