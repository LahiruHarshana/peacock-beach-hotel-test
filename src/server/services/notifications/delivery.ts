import "server-only";
import { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import type {
  DeliveryChannel,
  DeliveryStatus,
  NotificationDeliveryAttemptDoc,
  NotificationEventDefinition,
} from "@/lib/notifications/types";

export type ExternalChannelState =
  | "NOT_CONFIGURED"
  | "NOT_IMPLEMENTED"
  | "CONFIGURED_UNVERIFIED"
  | "VERIFIED_CONNECTED"
  | "ERROR";

export function resolveEmailChannelState(): ExternalChannelState {
  const from = process.env.PEACOCK_TRANSACTIONAL_EMAIL_FROM?.trim();
  const provider = process.env.PEACOCK_TRANSACTIONAL_EMAIL_PROVIDER?.trim();
  if (!from || !provider) return "NOT_CONFIGURED";
  return "CONFIGURED_UNVERIFIED";
}

export function listDeliveryChannelStates(): Record<DeliveryChannel, ExternalChannelState> {
  const email = resolveEmailChannelState();
  return {
    IN_APP: "VERIFIED_CONNECTED",
    EMAIL: email,
    SMS: "NOT_CONFIGURED",
    WHATSAPP: "NOT_CONFIGURED",
    TELEGRAM: "NOT_CONFIGURED",
    PUSH: "NOT_IMPLEMENTED" as ExternalChannelState,
  };
}

function initialExternalStatus(channel: DeliveryChannel): DeliveryStatus {
  if (channel === "IN_APP") return "DELIVERED";
  const states = listDeliveryChannelStates();
  const state = states[channel];
  if (state === "NOT_CONFIGURED" || state === "NOT_IMPLEMENTED") return "NOT_CONFIGURED";
  return "SKIPPED";
}

export async function queueExternalDeliveryAttempts(input: {
  eventId: string;
  notificationId: string;
  recipientId: string;
  def: NotificationEventDefinition;
  deliveryChannels?: DeliveryChannel[];
}) {
  const db = await getDb();
  const configured = input.deliveryChannels ?? input.def.supportedChannels;
  const channels = configured.filter((c) => c !== "IN_APP");
  const now = new Date();
  for (const channel of channels) {
    const status = initialExternalStatus(channel);
    const doc: NotificationDeliveryAttemptDoc = {
      _id: new ObjectId(),
      eventId: input.eventId,
      notificationId: input.notificationId,
      recipientId: input.recipientId,
      channel,
      status,
      attemptCount: 0,
      createdAt: now,
      lastAttemptAt: null,
      nextRetryAt: null,
      providerResponse: status === "NOT_CONFIGURED" ? "NOT_CONFIGURED" : null,
      failureReason: status === "NOT_CONFIGURED" ? "External channel not configured" : null,
    };
    try {
      await db.collection(COLLECTIONS.notificationDeliveryAttempts).insertOne(doc);
    } catch {
      /* idempotent per channel */
    }
  }
}

export async function retryDeliveryAttempt(id: string, actorId: string) {
  const db = await getDb();
  const attempt = await db.collection<NotificationDeliveryAttemptDoc>(COLLECTIONS.notificationDeliveryAttempts).findOne({
    _id: new ObjectId(id),
  });
  if (!attempt) return null;
  if (attempt.channel === "IN_APP") return attempt;
  const state = listDeliveryChannelStates()[attempt.channel];
  if (state === "NOT_CONFIGURED" || state === "NOT_IMPLEMENTED") {
    return db.collection<NotificationDeliveryAttemptDoc>(COLLECTIONS.notificationDeliveryAttempts).findOneAndUpdate(
      { _id: attempt._id },
      {
        $set: {
          status: "NOT_CONFIGURED",
          failureReason: "External channel not configured",
          lastAttemptAt: new Date(),
        },
        $inc: { attemptCount: 1 },
      },
      { returnDocument: "after" },
    );
  }
  return db.collection<NotificationDeliveryAttemptDoc>(COLLECTIONS.notificationDeliveryAttempts).findOneAndUpdate(
    { _id: attempt._id, status: { $in: ["FAILED", "RETRY_SCHEDULED", "SKIPPED"] } },
    {
      $set: {
        status: "FAILED",
        failureReason: "Provider adapter not implemented — manual retry recorded",
        lastAttemptAt: new Date(),
        providerResponse: `retried_by:${actorId}`,
      },
      $inc: { attemptCount: 1 },
    },
    { returnDocument: "after" },
  );
}