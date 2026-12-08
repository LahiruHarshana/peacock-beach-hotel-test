import { getRequestId, jsonSuccess, mapThrownError, jsonError } from "@/lib/errors/api";
import { verifyNotificationProcessorRequest } from "@/lib/notifications/processor-auth";
import { processNotificationBatch } from "@/server/services/notifications/process";
import { runReminderCycle } from "@/server/services/notifications/reminders";

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    if (!verifyNotificationProcessorRequest(req)) {
      return jsonError("FORBIDDEN", "Invalid processor authorization.", requestId, 403);
    }
    const url = new URL(req.url);
    const data = url.searchParams.get("reminders") === "1" ? await runReminderCycle() : await processNotificationBatch();
    return jsonSuccess(data, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}