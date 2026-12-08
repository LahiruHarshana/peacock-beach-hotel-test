/**
 * Manual / cron notification processor.
 *
 * Usage:
 *   PEACOCK_NOTIFICATION_PROCESSOR_SECRET=dev-secret \
 *   MONGODB_URI_TEST=mongodb://127.0.0.1:27018/?replicaSet=rs0 \
 *   tsx scripts/notification-processor.ts
 *
 * Or call POST /api/admin/notifications/process with Authorization: Bearer <secret>.
 */
import { processNotificationBatch } from "../src/server/services/notifications/process";
import { runReminderCycle } from "../src/server/services/notifications/reminders";

async function main() {
  const reminders = process.argv.includes("--reminders");
  const result = reminders ? await runReminderCycle() : await processNotificationBatch(`cli-${Date.now()}`);
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});