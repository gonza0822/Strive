import type { ConnectOptions } from "mongoose";
import type { MongoClientOptions } from "mongodb";

/** Small pool and short timeouts, safe for local Mongo and later serverless. */
export const mongooseConnectOptions: ConnectOptions = {
  maxPoolSize: 1,
  minPoolSize: 0,
  maxIdleTimeMS: 10_000,
  serverSelectionTimeoutMS: 8_000,
  connectTimeoutMS: 8_000,
  family: 4,
};

export const mongoClientOptions: MongoClientOptions = {
  maxPoolSize: 1,
  minPoolSize: 0,
  maxIdleTimeMS: 10_000,
  serverSelectionTimeoutMS: 8_000,
  connectTimeoutMS: 8_000,
  family: 4,
};
