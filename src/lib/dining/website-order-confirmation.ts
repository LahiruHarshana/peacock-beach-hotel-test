export const WEBSITE_ORDER_GUEST_CONFIRMATION_MESSAGE =
  "Your order has been received! We will prepare it according to your requirements. Thank you for choosing us!";

export function guestWhatsAppUrl(phone: string, message = WEBSITE_ORDER_GUEST_CONFIRMATION_MESSAGE): string | null {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}