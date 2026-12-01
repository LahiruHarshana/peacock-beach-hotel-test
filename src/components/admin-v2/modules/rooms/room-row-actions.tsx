"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

const linkClass =
  "inline-flex h-9 items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm font-medium hover:bg-[var(--admin-surface-muted)]";

export function RoomRowActions({
  id,
  slug,
  status,
  version,
}: {
  id: string;
  slug: string;
  status: string;
  version: number;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function publishToggle() {
    setLoading(true);
    const path = status === "PUBLISHED" ? "unpublish" : "publish";
    const res = await fetch(`/api/admin/rooms/${id}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version }),
    });
    const json = await res.json();
    setLoading(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Action failed");
      return;
    }
    toast.success(status === "PUBLISHED" ? "Room unpublished" : "Room published");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Link href={`/admin/rooms/${id}`} className={linkClass}>
        Edit
      </Link>
      {status === "PUBLISHED" ? (
        <Link href={`/en/rooms/${slug}`} target="_blank" rel="noopener noreferrer" className={linkClass}>
          Preview
        </Link>
      ) : null}
      <AdminButton variant="ghost" size="sm" disabled={loading} onClick={() => publishToggle()}>
        {status === "PUBLISHED" ? "Unpublish" : "Publish"}
      </AdminButton>
    </div>
  );
}