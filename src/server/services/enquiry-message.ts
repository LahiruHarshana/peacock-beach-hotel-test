import type { Locale } from "@/lib/validation/schemas";

export type EnquirySettings = {
  whatsappE164: string | null;
  telegramUrl: string | null;
};

export function enquiryMessage(input: {
  locale: Locale;
  guestName?: string;
  phone?: string;
  code?: string;
  roomTitle?: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  priceDisplay?: string;
}) {
  if (input.locale === "ru") {
    let text = "Здравствуйте! Запрос на проживание в Peacock Beach Hotel.";
    if (input.guestName) text += `\nИмя: ${input.guestName}`;
    if (input.phone) text += `\nТелефон: ${input.phone}`;
    if (input.code) text += `\nНомер запроса: ${input.code}`;
    if (input.roomTitle) text += `\nНомер: ${input.roomTitle}`;
    text += `\nЗаезд: ${input.checkIn}, выезд: ${input.checkOut}, гостей: ${input.guests}.`;
    if (input.priceDisplay) text += `\nОриентировочная цена: ${input.priceDisplay}.`;
    text += " Пожалуйста, подтвердите доступность и цену.";
    return text;
  }
  let text = "Hello! Room enquiry at Peacock Beach Hotel.";
  if (input.guestName) text += `\nName: ${input.guestName}`;
  if (input.phone) text += `\nPhone: ${input.phone}`;
  if (input.code) text += `\nReference: ${input.code}`;
  if (input.roomTitle) text += `\nRoom: ${input.roomTitle}`;
  text += `\nCheck-in: ${input.checkIn}, check-out: ${input.checkOut}, guests: ${input.guests}.`;
  if (input.priceDisplay) text += `\nIndicative rate: ${input.priceDisplay}.`;
  text += " Please confirm availability and rates.";
  return text;
}

export function composeEnquiry(
  settings: EnquirySettings,
  input: {
    locale: Locale;
    guestName?: string;
    phone?: string;
    code?: string;
    checkIn: string;
    checkOut: string;
    guests: number;
    channel: "whatsapp" | "telegram";
    roomTitle?: string;
    priceDisplay?: string;
  },
) {
  const message = enquiryMessage(input);
  if (input.channel === "whatsapp") {
    if (!settings.whatsappE164) {
      return { channel: "whatsapp" as const, url: null, message, copyFallback: true, configured: false };
    }
    const digits = settings.whatsappE164.replace(/\D/g, "");
    const url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    return { channel: "whatsapp" as const, url, message, copyFallback: true, configured: true };
  }
  if (!settings.telegramUrl) {
    return { channel: "telegram" as const, url: null, message, copyFallback: true, configured: false };
  }
  const base = settings.telegramUrl;
  const supportsPrefill = base.startsWith("https://t.me/") && !base.includes("joinchat");
  const url = supportsPrefill ? `${base}${base.includes("?") ? "&" : "?"}text=${encodeURIComponent(message)}` : base;
  return { channel: "telegram" as const, url, message, copyFallback: !supportsPrefill, configured: true };
}
