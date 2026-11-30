/** Open WhatsApp Click-to-Chat in a new tab; returns whether a window was opened. */
export function openWhatsAppHandoff(url: string | null | undefined): boolean {
  if (!url || typeof window === "undefined") return false;
  const opened = window.open(url, "_blank", "noopener,noreferrer");
  return opened != null;
}

export type WhatsAppPayload = {
  url: string | null;
  message: string;
  configured: boolean;
};