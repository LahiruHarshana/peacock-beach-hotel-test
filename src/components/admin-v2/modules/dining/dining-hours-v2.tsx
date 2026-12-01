"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AdminFormSection } from "@/components/admin-v2/forms/admin-form-section";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

export function DiningHoursV2({
  openTime,
  closeTime,
  slotMinutes,
  durationMinutes,
  maxPartySize,
}: {
  openTime: string;
  closeTime: string;
  slotMinutes: number;
  durationMinutes: number;
  maxPartySize: number;
}) {
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const data = new FormData(event.currentTarget);
    const res = await fetch("/api/admin/dining/tables", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        openTime: data.get("openTime"),
        closeTime: data.get("closeTime"),
        slotMinutes: Number(data.get("slotMinutes")),
        durationMinutes: Number(data.get("durationMinutes")),
        maxPartySize: Number(data.get("maxPartySize")),
      }),
    });
    const json = await res.json();
    setLoading(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Could not save hours");
      return;
    }
    toast.success("Dining hours updated");
  }

  return (
    <AdminFormSection title="Operating hours & availability" description="Changes affect public reservation slot calculations.">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs text-[var(--admin-text-secondary)]">
          Open
          <AdminInput className="mt-1" name="openTime" defaultValue={openTime} required />
        </label>
        <label className="text-xs text-[var(--admin-text-secondary)]">
          Close
          <AdminInput className="mt-1" name="closeTime" defaultValue={closeTime} required />
        </label>
        <label className="text-xs text-[var(--admin-text-secondary)]">
          Slot (min)
          <AdminInput className="mt-1" name="slotMinutes" type="number" defaultValue={slotMinutes} required />
        </label>
        <label className="text-xs text-[var(--admin-text-secondary)]">
          Seating duration
          <AdminInput className="mt-1" name="durationMinutes" type="number" defaultValue={durationMinutes} required />
        </label>
        <label className="text-xs text-[var(--admin-text-secondary)]">
          Max party
          <AdminInput className="mt-1" name="maxPartySize" type="number" defaultValue={maxPartySize} required />
        </label>
        <AdminLoadingButton type="submit" loading={loading} className="sm:col-span-2 lg:col-span-5">
          Save configuration
        </AdminLoadingButton>
      </form>
    </AdminFormSection>
  );
}