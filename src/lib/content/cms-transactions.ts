import { CrmTransactionUnavailableError, runInTransaction } from "@/lib/db/transaction";

export class CmsTransactionUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CmsTransactionUnavailableError";
  }
}

export async function runCmsTransaction<T>(fn: Parameters<typeof runInTransaction<T>>[0]): Promise<T> {
  try {
    return await runInTransaction(fn);
  } catch (error) {
    if (error instanceof CrmTransactionUnavailableError) {
      throw new CmsTransactionUnavailableError(error.message);
    }
    throw error;
  }
}