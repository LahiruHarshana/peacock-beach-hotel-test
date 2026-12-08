/**
 * Cron-friendly notification processor trigger.
 *
 * Invokes the authenticated admin API on the local app (systemd must be running).
 *
 * Usage on server:
 *   set -a && source /etc/peacock/production.env && set +a
 *   pnpm notifications:process
 *
 * Env:
 *   PEACOCK_NOTIFICATION_PROCESSOR_SECRET (required)
 *   APP_URL or NOTIFICATION_PROCESSOR_URL (default http://127.0.0.1:3000)
 */
async function main() {
  const secret = process.env.PEACOCK_NOTIFICATION_PROCESSOR_SECRET?.trim();
  if (!secret) {
    throw new Error("PEACOCK_NOTIFICATION_PROCESSOR_SECRET is required.");
  }
  const base = (process.env.NOTIFICATION_PROCESSOR_URL ?? process.env.APP_URL ?? "http://127.0.0.1:3000").replace(
    /\/$/,
    "",
  );
  const reminders = process.argv.includes("--reminders");
  const url = `${base}/api/admin/notifications/process${reminders ? "?reminders=1" : ""}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Processor HTTP ${response.status}: ${body.slice(0, 500)}`);
  }
  console.log(body);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});