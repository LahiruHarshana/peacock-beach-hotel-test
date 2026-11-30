import "server-only";
import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import type { Locale } from "@/lib/validation/schemas";

export type RoomEnquiryDoc = {
  _id: ObjectId;
  code: string;
  guestName: string;
  email?: string;
  phone?: string;
  locale: Locale;
  checkIn: string;
  checkOut: string;
  guests: number;
  roomSlug?: string;
  roomTitle?: string;
  priceDisplay?: number | null;
  currency?: string | null;
  channel: "whatsapp" | "telegram";
  createdAt: Date;
};

function newEnquiryCode() {
  return `RQ${randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function createRoomEnquiry(input: {
  guestName: string;
  locale: Locale;
  checkIn: string;
  checkOut: string;
  guests: number;
  channel: "whatsapp" | "telegram";
  roomSlug?: string;
  roomTitle?: string;
  priceDisplay?: number | null;
  currency?: string | null;
}) {
  const doc: RoomEnquiryDoc = {
    _id: new ObjectId(),
    code: newEnquiryCode(),
    guestName: input.guestName.trim(),
    locale: input.locale,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    guests: input.guests,
    channel: input.channel,
    roomSlug: input.roomSlug,
    roomTitle: input.roomTitle,
    priceDisplay: input.priceDisplay ?? null,
    currency: input.currency ?? null,
    createdAt: new Date(),
  };
  const db = await getDb();
  await db.collection<RoomEnquiryDoc>(COLLECTIONS.roomEnquiries).insertOne(doc);
  return doc;
}