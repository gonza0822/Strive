import dns from "dns";
import mongoose from "mongoose";
import { mongooseConnectOptions } from "@/lib/db/connectionOptions";

dns.setDefaultResultOrder("ipv4first");

declare global {
  var mongooseCache:
    | {
        conn: typeof mongoose | null;
        promise: Promise<typeof mongoose> | null;
        uri: string | null;
      }
    | undefined;
}

const cached = global.mongooseCache ?? {
  conn: null,
  promise: null,
  uri: null,
};

global.mongooseCache = cached;

/** Drops a dead pooled connection so the next call can open a new one. */
async function clearCache(): Promise<void> {
  const conn = cached.conn;
  cached.conn = null;
  cached.promise = null;
  cached.uri = null;

  if (conn && conn.connection.readyState !== 0) {
    await conn.disconnect().catch(() => undefined);
  }
}

/** Opens one shared Mongoose connection and reuses it across requests. */
export async function connectMongo(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Missing MONGODB_URI");
  }

  if (cached.conn && cached.uri === uri && cached.conn.connection.readyState === 1) {
    return cached.conn;
  }

  if (cached.uri && cached.uri !== uri) {
    await clearCache();
  }

  if (!cached.promise) {
    cached.uri = uri;
    cached.promise = mongoose.connect(uri, mongooseConnectOptions).then((conn) => {
      cached.conn = conn;
      return conn;
    });
  }

  try {
    return await cached.promise;
  } catch (error) {
    await clearCache();
    throw error;
  }
}
