"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { formatHotelDateTime } from "@/lib/admin/timezone";

export type GlobalFollowUpRow = {
  id: string;
  enquiryId: string;
  title: string;
  description: string;
  dueAt: string;
  status: string;
  assignedStaffId: string;
  version: number;
  overdue: boolean;
};

export function EnquiryFollowUpsWorkspace({ items }: { items: GlobalFollowUpRow[] }) {
  const router = useRouter();

  return (
    <CardList>
      {items.length === 0 ? (
        <AdminCard>
          <AdminCardBody className="py-10 text-center text-sm text-[var(--admin-text-secondary)]">No follow-ups in this view.</AdminCardBody>
        </AdminCard>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            return (
              <li key={item.id}>
                <AdminCard>
                  <AdminCardBody className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <Link href={`/admin/enquiries/${item.enquiryId}`} className="font-medium text-[var(--admin-primary)] hover:underline">
                        {item.title}
                      </Link>
                      <p className="text-xs text-[var(--admin-text-secondary)]">{formatHotelDateTime(new Date(item.dueAt))}</p>
                      {item.overdue ? <p className="text-xs text-[var(--admin-warning)]">Overdue</p> : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <AdminStatusBadge status={item.status} />
                      {item.status === "PENDING" ? (
                        <AdminButton
                          size="sm"
                          onClick={() =>
                            fetch(`/api/admin/enquiries/follow-ups/${item.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ version: item.version, status: "COMPLETED" }),
                            }).then(() => router.refresh())
                          }
                        >
                          Complete
                        </AdminButton>
                      ) : null}
                    </div>
                  </AdminCardBody>
                </AdminCard>
              </li>
            );
          })}
        </ul>
      )}
    </CardList>
  );
}

function CardList({ children }: { children: React.ReactNode }) {
  return <div>{children}</div>;
}