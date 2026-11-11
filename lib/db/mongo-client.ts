import dns from "dns";
import { MongoClient } from "mongodb";
import { mongoClientOptions } from "@/lib/db/connectionOptions";

dns.setDefaultResultOrder("ipv4first");

declare global {
  var mongoClientCache:
    | {
        client: MongoClient | null;
        promise: Promise<MongoClient> | null;
        uri: string | null;
      }
    | undefined;
}

const cached = global.mongoClientCache ?? {
  client: null,
  promise: null,
  uri: null,
};

global.mongoClientCache = cached;

/** Returns a shared MongoClient promise for Auth.js adapter use. */
function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Missing MONGODB_URI");
  }

  if (cached.uri && cached.uri !== uri) {
    cached.promise = null;
    void cached.client?.close().catch(() => undefined);
    cached.client = null;
    cached.uri = null;
  }

  if (cached.promise && cached.uri === uri) {
    return cached.promise;
  }

  const client = new MongoClient(uri, mongoClientOptions);
  cached.uri = uri;
  cached.promise = client.connect().then((connected) => {
    cached.client = connected;
    return connected;
  });

  return cached.promise.catch((error) => {
    cached.promise = null;
    cached.client = null;
    cached.uri = null;
    throw error;
  });
}

const clientPromise = {
  then(onFulfilled, onRejected) {
    return getClientPromise().then(onFulfilled, onRejected);
  },
  catch(onRejected) {
    return getClientPromise().catch(onRejected);
  },
  finally(onFinally) {
    return getClientPromise().finally(onFinally);
  },
  [Symbol.toStringTag]: "Promise",
} as Promise<MongoClient>;

export default clientPromise;
