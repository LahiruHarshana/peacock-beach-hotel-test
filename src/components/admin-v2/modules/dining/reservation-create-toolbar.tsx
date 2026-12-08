"use client";

import { ReservationAdminActions } from "@/components/admin-v2/modules/dining/reservation-admin-actions";

export function ReservationCreateToolbar({ tables }: { tables: Array<{ id: string; name: string; seats: number }> }) {
  return <ReservationAdminActions tables={tables} selected={null} onClose={() => undefined} />;
}