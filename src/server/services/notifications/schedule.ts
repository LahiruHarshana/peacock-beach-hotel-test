import "server-only";
import { processNotificationBatch } from "@/server/services/notifications/process";

/** Bounded in-process flush — not a durable scheduler. Pair with `pnpm notifications:process` or cron POST. */
export function scheduleNotificationProcessing() {
  queueMicrotask(() => {
    void processNotificationBatch(`inline-${Date.now()}`).catch(() => undefined);
  });
}