import "server-only";
import type { Locale } from "@/lib/validation/schemas";
import { getSiteSettings } from "@/server/repositories/site-settings";
import type { OrderDoc, OrderLine, ReservationDoc } from "@/server/repositories/dining";
import { formatMinutes } from "@/lib/dining/slots";

export type WhatsAppHandoff = {
  url: string | null;
  message: string;
  configured: boolean;
};

function waUrl(digits: string, message: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppFromSettings(whatsappE164: string | null, message: string): WhatsAppHandoff {
  if (!whatsappE164) {
    return { url: null, message, configured: false };
  }
  const digits = whatsappE164.replace(/\D/g, "");
  if (!digits) return { url: null, message, configured: false };
  return { url: waUrl(digits, message), message, configured: true };
}

function lineLabel(line: OrderLine, locale: Locale) {
  const name = line.name[locale];
  const opts = line.selections.map((s) => s.label[locale]).filter(Boolean).join(", ");
  const detail = opts ? `${name} (${opts})` : name;
  return `• ${line.quantity} × ${detail} — ${line.unitPrice.toFixed(2)} (line ${line.lineTotal.toFixed(2)})`;
}

export function diningReservationWhatsAppMessage(
  reservation: ReservationDoc,
  order: OrderDoc | undefined,
  locale: Locale,
) {
  const time = formatMinutes(reservation.startMinutes);
  if (locale === "ru") {
    let text = `Здравствуйте! Подтверждение брони стола в Peacock Beach Hotel.

Имя: ${reservation.guestName}
Код брони: ${reservation.code}
Дата: ${reservation.date}
Время: ${time}
Гостей: ${reservation.guests}
Стол: ${reservation.tableName}`;
    if (reservation.notes) text += `\nПримечание: ${reservation.notes}`;
    if (order) {
      text += `\n\nПредзаказ (код ${order.code}):`;
      for (const line of order.items) text += `\n${lineLabel(line, locale)}`;
      text += `\nИтого: ${order.currency} ${order.total.toFixed(2)} (оплата в ресторане)`;
    }
    text += "\n\nПожалуйста, подтвердите бронь.";
    return text;
  }
  let text = `Hello! Table reservation at Peacock Beach Hotel.

Name: ${reservation.guestName}
Reservation code: ${reservation.code}
Date: ${reservation.date}
Time: ${time}
Guests: ${reservation.guests}
Table: ${reservation.tableName}`;
  if (reservation.notes) text += `\nNote: ${reservation.notes}`;
  if (order) {
    text += `\n\nPre-order (code ${order.code}):`;
    for (const line of order.items) text += `\n${lineLabel(line, locale)}`;
    text += `\nTotal: ${order.currency} ${order.total.toFixed(2)} (pay at restaurant)`;
  }
  text += "\n\nPlease confirm this reservation.";
  return text;
}

export function diningOrderWhatsAppMessage(
  order: OrderDoc,
  reservation: ReservationDoc | null | undefined,
  locale: Locale,
) {
  if (locale === "ru") {
    let text = `Здравствуйте! Заказ еды в Peacock Beach Hotel.

Имя: ${order.guestName}
Код заказа: ${order.code}`;
    if (reservation) {
      text += `\nБронь стола: ${reservation.code} (${reservation.date}, ${formatMinutes(reservation.startMinutes)}, ${reservation.guests} гостей, стол ${reservation.tableName})`;
    }
    text += "\n\nБлюда:";
    for (const line of order.items) text += `\n${lineLabel(line, locale)}`;
    text += `\n\nИтого: ${order.currency} ${order.total.toFixed(2)} (оплата в ресторане)`;
    if (order.notes) text += `\nПримечание: ${order.notes}`;
    text += "\n\nПожалуйста, подтвердите заказ.";
    return text;
  }
  let text = `Hello! Restaurant order at Peacock Beach Hotel.

Name: ${order.guestName}
Order code: ${order.code}`;
  if (reservation) {
    text += `\nLinked table reservation: ${reservation.code} (${reservation.date}, ${formatMinutes(reservation.startMinutes)}, ${reservation.guests} guests, table ${reservation.tableName})`;
  }
  text += "\n\nItems:";
  for (const line of order.items) text += `\n${lineLabel(line, locale)}`;
  text += `\n\nTotal: ${order.currency} ${order.total.toFixed(2)} (pay at restaurant)`;
  if (order.notes) text += `\nNote: ${order.notes}`;
  text += "\n\nPlease confirm this order.";
  return text;
}

export function roomEnquiryWhatsAppMessage(input: {
  locale: Locale;
  guestName: string;
  phone?: string;
  code: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  roomTitle?: string;
  priceDisplay?: string;
}) {
  if (input.locale === "ru") {
    let text = `Здравствуйте! Запрос на проживание в Peacock Beach Hotel.

Имя: ${input.guestName}${input.phone ? `\nТелефон: ${input.phone}` : ""}
Номер запроса: ${input.code}`;
    if (input.roomTitle) text += `\nНомер: ${input.roomTitle}`;
    text += `\nЗаезд: ${input.checkIn}
Выезд: ${input.checkOut}
Гостей: ${input.guests}`;
    if (input.priceDisplay) text += `\nОриентировочная цена: ${input.priceDisplay}`;
    text += "\n\nПожалуйста, подтвердите доступность и стоимость.";
    return text;
  }
  let text = `Hello! Room enquiry at Peacock Beach Hotel.

Name: ${input.guestName}${input.phone ? `\nPhone: ${input.phone}` : ""}
Reference: ${input.code}`;
  if (input.roomTitle) text += `\nRoom: ${input.roomTitle}`;
  text += `\nCheck-in: ${input.checkIn}
Check-out: ${input.checkOut}
Guests: ${input.guests}`;
  if (input.priceDisplay) text += `\nIndicative rate: ${input.priceDisplay}`;
  text += "\n\nPlease confirm availability and rates.";
  return text;
}

export async function handoffDiningReservation(reservation: ReservationDoc, order: OrderDoc | undefined) {
  const settings = await getSiteSettings();
  const locale = reservation.locale;
  const message = diningReservationWhatsAppMessage(reservation, order, locale);
  return buildWhatsAppFromSettings(settings.whatsappE164, message);
}

export async function handoffDiningOrder(order: OrderDoc, reservation: ReservationDoc | null) {
  const settings = await getSiteSettings();
  const message = diningOrderWhatsAppMessage(order, reservation ?? undefined, order.locale);
  return buildWhatsAppFromSettings(settings.whatsappE164, message);
}

export async function handoffRoomEnquiry(input: Parameters<typeof roomEnquiryWhatsAppMessage>[0]) {
  const settings = await getSiteSettings();
  const message = roomEnquiryWhatsAppMessage(input);
  return buildWhatsAppFromSettings(settings.whatsappE164, message);
}

export function serializeOrderLines(items: OrderLine[], locale: Locale) {
  return items.map((line) => ({
    name: line.name[locale],
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    lineTotal: line.lineTotal,
  }));
}

export function serializeOrderResponse(order: OrderDoc, reservation: ReservationDoc | null) {
  const locale = order.locale;
  return {
    code: order.code,
    guestName: order.guestName,
    status: order.status,
    total: order.total,
    currency: order.currency,
    payAtRestaurant: true,
    reservationCode: order.reservationCode,
    items: serializeOrderLines(order.items, locale),
    reservation: reservation
      ? {
          code: reservation.code,
          date: reservation.date,
          time: formatMinutes(reservation.startMinutes),
          guests: reservation.guests,
          tableName: reservation.tableName,
        }
      : undefined,
  };
}

export function serializeReservationResponse(
  reservation: ReservationDoc,
  order: OrderDoc | undefined,
) {
  const locale = reservation.locale;
  return {
    code: reservation.code,
    guestName: reservation.guestName,
    date: reservation.date,
    time: formatMinutes(reservation.startMinutes),
    guests: reservation.guests,
    tableName: reservation.tableName,
    status: reservation.status,
    order: order
      ? {
          code: order.code,
          total: order.total,
          currency: order.currency,
          status: order.status,
          items: serializeOrderLines(order.items, locale),
        }
      : undefined,
  };
}