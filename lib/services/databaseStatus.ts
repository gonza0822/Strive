import { connectMongo } from "@/lib/db/mongodb";

export type DatabaseStatus =
  | { ok: true }
  | { ok: false; reason: "missing-config" | "unreachable" };

/** Checks whether the app can reach the database, without exposing internals. */
export async function checkDatabase(): Promise<DatabaseStatus> {
  if (!process.env.MONGODB_URI) {
    return { ok: false, reason: "missing-config" };
  }

  try {
    await connectMongo();
    return { ok: true };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}
