"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { AdminConfirmDialog } from "@/components/admin-v2/dialogs/admin-confirm-dialog";
import { AdminDetailDrawer } from "@/components/admin-v2/dialogs/admin-detail-drawer";
import { formatHotelDateTime } from "@/lib/admin/timezone";

export type ReviewRow = {
  id: string;
  authorDisplayName: string;
  text: string;
  locale: string;
  rating?: number;
  status: string;
  createdAt: string;
  version: number;
};

export function ReviewsInbox({ items }: { items: ReviewRow[] }) {
  const router = useRouter();
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<ReviewRow | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; version: number; action: "APPROVE" | "REJECT" } | null>(null);

  async function moderate(id: string, version: number, action: "APPROVE" | "REJECT") {
    setConfirm(null);
    setPending((s) => new Set(s).add(id));
    const res = await fetch(`/api/admin/reviews/${id}/moderate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, version }),
    });
    const json = await res.json();
    setPending((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
    if (!json.ok) {
      if (json.error?.code === "CONFLICT" || res.status === 409) {
        toast.error("This review changed elsewhere. Refresh and try again.");
        router.refresh();
        return;
      }
      toast.error(json.error?.message ?? "Moderation failed");
      return;
    }
    toast.success(action === "APPROVE" ? "Review approved" : "Review rejected");
    setSelected(null);
    router.refresh();
  }

  if (items.length === 0) {
    return (
      <AdminCard>
        <AdminCardBody className="py-12 text-center text-sm text-[var(--admin-text-secondary)]">
          No reviews match your filters.
        </AdminCardBody>
      </AdminCard>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {items.map((review) => (
          <AdminCard key={review.id}>
            <AdminCardBody>
              <button type="button" className="w-full text-left" onClick={() => setSelected(review)}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--admin-text-secondary)]">
                      {review.authorDisplayName} · {review.locale}
                      {review.rating ? ` · ${review.rating}★` : ""}
                    </p>
                    <p className="mt-3 line-clamp-3 text-base leading-7 text-[var(--admin-text-primary)]">
                      &ldquo;{review.text}&rdquo;
                    </p>
                    <p className="mt-2 text-xs text-[var(--admin-text-secondary)]">
                      Submitted {formatHotelDateTime(new Date(review.createdAt))}
                    </p>
                  </div>
                  <AdminStatusBadge status={review.status} />
                </div>
              </button>
              {review.status === "PENDING" ? (
                <div className="mt-4 flex gap-2">
                  <AdminButton
                    size="sm"
                    disabled={pending.has(review.id)}
                    onClick={() => setConfirm({ id: review.id, version: review.version, action: "APPROVE" })}
                  >
                    Approve
                  </AdminButton>
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    disabled={pending.has(review.id)}
                    onClick={() => setConfirm({ id: review.id, version: review.version, action: "REJECT" })}
                  >
                    Reject
                  </AdminButton>
                </div>
              ) : null}
            </AdminCardBody>
          </AdminCard>
        ))}
      </div>
      <AdminDetailDrawer
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.authorDisplayName ?? "Review"}
        description={selected ? `${selected.locale} · ${formatHotelDateTime(new Date(selected.createdAt))}` : undefined}
        footer={
          selected?.status === "PENDING" ? (
            <div className="flex gap-2">
              <AdminButton size="sm" onClick={() => setConfirm({ id: selected.id, version: selected.version, action: "APPROVE" })}>
                Approve
              </AdminButton>
              <AdminButton size="sm" variant="secondary" onClick={() => setConfirm({ id: selected.id, version: selected.version, action: "REJECT" })}>
                Reject
              </AdminButton>
            </div>
          ) : null
        }
      >
        {selected ? (
          <ReviewBody review={selected} />
        ) : null}
      </AdminDetailDrawer>
      <AdminConfirmDialog
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm?.action === "APPROVE" ? "Approve review?" : "Reject review?"}
        description="This updates public visibility according to existing moderation rules."
        confirmLabel={confirm?.action === "APPROVE" ? "Approve" : "Reject"}
        destructive={confirm?.action === "REJECT"}
        loading={confirm ? pending.has(confirm.id) : false}
        onConfirm={() => {
          if (!confirm) return;
          void moderate(confirm.id, confirm.version, confirm.action);
        }}
      />
    </>
  );
}

function ReviewBody({ review }: { review: ReviewRow }) {
  return (
    <div className="space-y-4 text-sm">
      <AdminStatusBadge status={review.status} />
      {review.rating ? <p>Rating: {review.rating} / 5</p> : null}
      <p className="text-base leading-7 text-[var(--admin-text-primary)]">&ldquo;{review.text}&rdquo;</p>
    </div>
  );
}