export type CommunicationLink = {
  kind: "whatsapp" | "telegram" | "email" | "phone";
  label: string;
  href: string;
};

export function buildGuestCommunicationLinks(input: {
  channel: string;
  guestName: string;
  code: string;
  phone?: string | null;
  email?: string | null;
  hotelWhatsappE164?: string | null;
  hotelTelegramUrl?: string | null;
}): CommunicationLink[] {
  const links: CommunicationLink[] = [];
  const text = encodeURIComponent(`Hello ${input.guestName}, regarding your enquiry ${input.code} at Peacock Beach Hotel.`);
  if (input.hotelWhatsappE164 && (input.channel === "whatsapp" || input.phone)) {
    const digits = input.hotelWhatsappE164.replace(/\D/g, "");
    links.push({
      kind: "whatsapp",
      label: "Open WhatsApp",
      href: `https://wa.me/${digits}?text=${text}`,
    });
  }
  if (input.hotelTelegramUrl && input.channel === "telegram") {
    links.push({ kind: "telegram", label: "Open Telegram", href: input.hotelTelegramUrl });
  }
  if (input.email) {
    const subject = encodeURIComponent(`Peacock Beach Hotel — enquiry ${input.code}`);
    links.push({ kind: "email", label: "Compose email", href: `mailto:${input.email}?subject=${subject}&body=${text}` });
  }
  if (input.phone) {
    const tel = input.phone.replace(/[^\d+]/g, "");
    if (tel.length >= 8) links.push({ kind: "phone", label: "Call guest", href: `tel:${tel}` });
  }
  return links;
}

export const MESSAGE_TEMPLATES = {
  acknowledgement: "Thank you for your enquiry. We are reviewing availability for your requested dates.",
  roomInfo: "Sharing room details and amenities for your requested stay.",
  availability: "We would like to discuss availability and options for your travel dates.",
  bookingFollowUp: "Following up on your booking confirmation details.",
  reminder: "Friendly reminder about your room enquiry with Peacock Beach Hotel.",
} as const;