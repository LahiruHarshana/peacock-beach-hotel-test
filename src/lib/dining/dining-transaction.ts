import { CrmTransactionUnavailableError, runInTransaction } from "@/lib/db/transaction";

export class DiningTransactionUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DiningTransactionUnavailableError";
  }
}

export async function runDiningTransaction<T>(fn: Parameters<typeof runInTransaction<T>>[0]): Promise<T> {
  try {
    return await runInTransaction(fn);
  } catch (error) {
    if (error instanceof CrmTransactionUnavailableError) {
      throw new DiningTransactionUnavailableError(error.message);
    }
    throw error;
  }
}