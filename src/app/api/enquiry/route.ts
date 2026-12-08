import { enquirySchema } from "@/lib/validation/schemas";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { composeEnquiry } from "@/server/services/enquiry-message";
import { handoffRoomEnquiry } from "@/server/services/whatsapp-handoff";
import { consumeRateLimit } from "@/server/services/rate-limit";
import { getEnv } from "@/lib/env";
import { clientAddress } from "@/lib/security/client-address";
import { getPublishedRoomBySlug, formatRoomPrice } from "@/server/repositories/rooms";
import { createRoomEnquiry } from "@/server/repositories/room-enquiries";
import { getSiteSettings } from "@/server/repositories/site-settings";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { scheduleNotificationProcessing } from "@/server/services/notifications/schedule";

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const caller = clientAddress(req.headers, getEnv().TRUSTED_PROXY_HOPS);
    await consumeRateLimit(`enquiry:${caller}`, 20, 60_000);
    const body = await req.json();
    const parsed = enquirySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Please review the highlighted fields.",
        requestId,
        422,
        parsed.error.flatten().fieldErrors as Record<string, string[]>,
      );
    }

    let roomTitle: string | undefined;
    let priceDisplay: number | null | undefined;
    let currency: string | null | undefined;
    if (parsed.data.roomSlug) {
      const room = await getPublishedRoomBySlug(parsed.data.roomSlug);
      if (!room) {
        return jsonError("NOT_FOUND", "Room not found.", requestId, 404);
      }
      if (parsed.data.guests > room.capacity) {
        return jsonError(
          "VALIDATION_ERROR",
          "Guest count exceeds published room capacity.",
          requestId,
          422,
        );
      }
      roomTitle = room.name[parsed.data.locale];
      priceDisplay = room.priceDisplay;
      currency = room.currency;
    }

    const saved = await createRoomEnquiry({
      guestName: parsed.data.guestName,
      phone: parsed.data.phone,
      locale: parsed.data.locale,
      checkIn: parsed.data.checkIn,
      checkOut: parsed.data.checkOut,
      guests: parsed.data.guests,
      channel: parsed.data.channel,
      roomSlug: parsed.data.roomSlug,
      roomTitle,
      priceDisplay,
      currency,
    });
    await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: String(saved._id),
      payload: { code: saved.code },
    });
    scheduleNotificationProcessing();

    const indicativePrice =
      roomTitle && priceDisplay != null
        ? formatRoomPrice({ priceDisplay, currency: currency ?? "USD" }, parsed.data.locale)
        : undefined;

    if (parsed.data.channel === "whatsapp") {
      const whatsapp = await handoffRoomEnquiry({
        locale: parsed.data.locale,
        guestName: saved.guestName,
        phone: saved.phone,
        code: saved.code,
        checkIn: parsed.data.checkIn,
        checkOut: parsed.data.checkOut,
        guests: parsed.data.guests,
        roomTitle,
        priceDisplay: indicativePrice,
      });
      return jsonSuccess(
        {
          code: saved.code,
          channel: "whatsapp" as const,
          ...whatsapp,
          copyFallback: true,
        },
        requestId,
      );
    }

    const settings = await getSiteSettings();
    const handoff = composeEnquiry(settings, {
      locale: parsed.data.locale,
      guestName: saved.guestName,
      phone: saved.phone,
      code: saved.code,
      checkIn: parsed.data.checkIn,
      checkOut: parsed.data.checkOut,
      guests: parsed.data.guests,
      channel: parsed.data.channel,
      roomTitle,
      priceDisplay: indicativePrice,
    });

    return jsonSuccess(
      {
        code: saved.code,
        ...handoff,
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}