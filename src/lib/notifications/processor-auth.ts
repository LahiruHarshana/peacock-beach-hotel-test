import "server-only";

export function verifyNotificationProcessorRequest(req: Request): boolean {
  const secret = process.env.PEACOCK_NOTIFICATION_PROCESSOR_SECRET?.trim();
  if (!secret) return false;
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return false;
  return header.slice("Bearer ".length) === secret;
}