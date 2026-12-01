import "server-only";
import type { ClientSession, MongoError } from "mongodb";
import { getMongoClient } from "@/lib/db/client";

export type TxSession = { session: ClientSession };

/** Mongo error codes when multi-document transactions are unavailable (standalone). */
const TRANSACTION_UNSUPPORTED = new Set([20, 303, 251]);

export class CrmTransactionUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CrmTransactionUnavailableError";
  }
}

function isTransactionUnsupported(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? Number((error as MongoError).code) : NaN;
  const message = "message" in error ? String((error as { message?: string }).message) : "";
  if (TRANSACTION_UNSUPPORTED.has(code)) return true;
  return /replica set|transaction/i.test(message);
}

/**
 * Runs a multi-document callback inside a MongoDB transaction (replica set / Atlas).
 * Retries are handled by the driver via `withTransaction`.
 * Throws {@link CrmTransactionUnavailableError} when the deployment cannot support transactions.
 */
let transactionSupport: boolean | null = null;

export async function mongoSupportsMultiDocumentTransactions(): Promise<boolean> {
  if (transactionSupport !== null) return transactionSupport;
  const client = await getMongoClient();
  const session = client.startSession();
  try {
    const db = client.db();
    await session.withTransaction(async () => {
      await db.collection("_crm_tx_probe").insertOne({ probe: true }, { session });
      await db.collection("_crm_tx_probe").deleteOne({ probe: true }, { session });
    });
    transactionSupport = true;
  } catch (error) {
    transactionSupport = !isTransactionUnsupported(error) ? false : false;
  } finally {
    await session.endSession();
  }
  return transactionSupport;
}

export async function runInTransaction<T>(fn: (ctx: TxSession) => Promise<T>): Promise<T> {
  const client = await getMongoClient();
  const session = client.startSession();
  try {
    let output: T | undefined;
    await session.withTransaction(async () => {
      output = await fn({ session });
    });
    if (output === undefined) {
      throw new Error("Transaction callback did not return a value.");
    }
    return output;
  } catch (error) {
    if (isTransactionUnsupported(error)) {
      throw new CrmTransactionUnavailableError(
        "MongoDB multi-document transactions require a replica set. Use Atlas or a local replica set for CRM atomicity.",
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }
}