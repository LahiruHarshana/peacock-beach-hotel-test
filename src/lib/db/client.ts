import "server-only";
import { MongoClient, type Db } from "mongodb";
import { getEnv } from "@/lib/env";

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

function connectClient(uri: string): Promise<MongoClient> {
  return new MongoClient(uri, { serverSelectionTimeoutMS: 10000 }).connect();
}

function getClientPromise(): Promise<MongoClient> {
  const { MONGODB_URI } = getEnv();
  if (!global._mongoClientPromise) {
    const attempt: { promise?: Promise<MongoClient> } = {};
    attempt.promise = (async () => {
      try {
        return await connectClient(MONGODB_URI);
      } catch (first) {
        try {
          return await connectClient(MONGODB_URI);
        } catch {
          if (global._mongoClientPromise === attempt.promise) {
            global._mongoClientPromise = undefined;
          }
          throw first;
        }
      }
    })();
    global._mongoClientPromise = attempt.promise;
  }
  return global._mongoClientPromise;
}

/** Drop a failed client so the next request opens a new connection. */
export function resetMongoClient(): void {
  const pending = global._mongoClientPromise;
  global._mongoClientPromise = undefined;
  void pending?.then((client) => client.close()).catch(() => undefined);
}

export async function getDb(): Promise<Db> {
  try {
    const client = await getClientPromise();
    return client.db(getEnv().MONGODB_DB);
  } catch (error) {
    resetMongoClient();
    throw error;
  }
}

export async function getMongoClient(): Promise<MongoClient> {
  return getClientPromise();
}
