"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminCard, AdminCardBody, AdminCardHeader } from "@/components/admin-v2/ui/admin-card";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminConfirmDialog } from "@/components/admin-v2/dialogs/admin-confirm-dialog";
import { formatHotelDateTime } from "@/lib/admin/timezone";
import type { EnquiryDetailDto } from "@/lib/enquiries/dto";
import { ENQUIRY_PRIORITIES, ENQUIRY_STATUSES } from "@/lib/enquiries/types";
import { MESSAGE_TEMPLATES, buildGuestCommunicationLinks } from "@/lib/enquiries/communication";
import { openWhatsAppHandoff } from "@/lib/whatsapp/open-handoff";

export type StaffOption = { id: string; name: string };
export type NoteRow = { id: string; authorId: string; content: string; createdAt: string };
export type ActivityRow = {
  id: string;
  action: string;
  previousStatus?: string;
  newStatus?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
};
export type FollowUpRow = {
  id: string;
  title: string;
  description: string;
  dueAt: string;
  status: string;
  version: number;
};

export function EnquiryDetailWorkspace({
  enquiry,
  staff,
  notes,
  activities,
  followUps,
  canPii,
  hotelWhatsapp,
  hotelTelegram,
}: {
  enquiry: EnquiryDetailDto;
  staff: StaffOption[];
  notes: NoteRow[];
  activities: ActivityRow[];
  followUps: FollowUpRow[];
  canPii: boolean;
  hotelWhatsapp: string | null;
  hotelTelegram: string | null;
}) {
  const router = useRouter();
  const [version, setVersion] = useState(enquiry.crm.version);
  const [noteDraft, setNoteDraft] = useState("");
  const [statusDialog, setStatusDialog] = useState<{ status: string } | null>(null);
  const [closureReason, setClosureReason] = useState("");
  const [commSummary, setCommSummary] = useState("");
  const [followTitle, setFollowTitle] = useState("");
  const [followDue, setFollowDue] = useState("");

  const links = useMemo(() => {
    if (!canPii || !enquiry.guest) return [];
    return buildGuestCommunicationLinks({
      channel: enquiry.channel,
      guestName: enquiry.guest.name,
      code: enquiry.code,
      phone: enquiry.guest.phone,
      email: enquiry.guest.email,
      hotelWhatsappE164: hotelWhatsapp,
      hotelTelegramUrl: hotelTelegram,
    });
  }, [canPii, enquiry, hotelWhatsapp, hotelTelegram]);

  async function postJson(path: string, body: unknown) {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json();
    if (!json.ok) {
      if (res.status === 409) {
        toast.error("Record changed elsewhere. Refreshing…");
        router.refresh();
        return null;
      }
      toast.error(json.error?.message ?? "Request failed");
      return null;
    }
    if (json.data?.enquiry?.crm?.version) setVersion(json.data.enquiry.crm.version);
    return json.data;
  }

  async function putJson(path: string, body: unknown) {
    const res = await fetch(path, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json();
    if (!json.ok) {
      if (res.status === 409) {
        toast.error("Record changed elsewhere. Refreshing…");
        router.refresh();
        return null;
      }
      toast.error(json.error?.message ?? "Request failed");
      return null;
    }
    if (json.data?.enquiry?.crm?.version) setVersion(json.data.enquiry.crm.version);
    toast.success("Saved");
    router.refresh();
    return json.data;
  }

  async function patchJson(path: string, body: unknown) {
    const res = await fetch(path, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json();
    if (!json.ok) {
      if (res.status === 409) {
        toast.error("Record changed elsewhere. Refreshing…");
        router.refresh();
        return null;
      }
      toast.error(json.error?.message ?? "Request failed");
      return null;
    }
    if (json.data?.enquiry?.crm?.version) setVersion(json.data.enquiry.crm.version);
    toast.success("Updated");
    router.refresh();
    return json.data;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-[var(--admin-text-secondary)]">Enquiry</p>
          <h2 className="text-2xl font-semibold">{enquiry.code}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <AdminStatusBadge status={enquiry.crm.status} />
            <AdminStatusBadge status={enquiry.crm.priority} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {ENQUIRY_STATUSES.filter((s) => s !== enquiry.crm.status).map((status) => (
            <AdminButton key={status} size="sm" variant="secondary" onClick={() => setStatusDialog({ status })}>
              → {status}
            </AdminButton>
          ))}
        </div>
      </header>

      <DetailInfoGrid enquiry={enquiry} canPii={canPii} staff={staff} version={version} patchJson={patchJson} putJson={putJson} />

      {canPii && enquiry.guest ? (
        <AdminCard>
          <AdminCardHeader>
            <h3 className="text-sm font-semibold">Communication</h3>
          </AdminCardHeader>
          <AdminCardBody className="space-y-3">
            <p className="text-xs text-[var(--admin-text-secondary)]">
              The public enquiry form does not collect guest email or phone. Links appear only when stored contact data or hotel handoff
              channels exist. Opening a link does not log contact — use Log communication after you speak with the guest.
            </p>
            <div className="flex flex-wrap gap-2">
              {links.map((link) => (
                <AdminButton
                  key={link.kind}
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (link.kind === "whatsapp") openWhatsAppHandoff(link.href);
                    else window.open(link.href, "_blank", "noopener,noreferrer");
                  }}
                >
                  {link.label}
                </AdminButton>
              ))}
            </div>
            <details className="text-sm">
              <summary className="cursor-pointer text-[var(--admin-text-secondary)]">Message templates</summary>
              <ul className="mt-2 space-y-1 text-xs">
                {Object.entries(MESSAGE_TEMPLATES).map(([key, text]) => (
                  <li key={key}>
                    <button type="button" className="text-left hover:underline" onClick={() => navigator.clipboard.writeText(text)}>
                      {text}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
            <AdminInput value={commSummary} onChange={(e) => setCommSummary(e.target.value)} placeholder="Summary of contact (required to log)" />
            <AdminButton
              size="sm"
              disabled={!commSummary.trim()}
              onClick={() =>
                postJson(`/api/admin/enquiries/${enquiry.id}/communication`, {
                  version,
                  channel: enquiry.channel,
                  summary: commSummary.trim(),
                }).then(() => {
                  setCommSummary("");
                  router.refresh();
                })
              }
            >
              Log communication
            </AdminButton>
          </AdminCardBody>
        </AdminCard>
      ) : null}

      <AdminCard>
        <AdminCardHeader>
          <h3 className="text-sm font-semibold">Internal notes</h3>
        </AdminCardHeader>
        <AdminCardBody className="space-y-3">
          <textarea
            className="min-h-[88px] w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3 text-sm"
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            maxLength={4000}
          />
          <AdminButton
            size="sm"
            disabled={!noteDraft.trim()}
            onClick={() =>
              fetch(`/api/admin/enquiries/${enquiry.id}/notes`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content: noteDraft.trim() }),
              }).then(async (res) => {
                const json = await res.json();
                if (json.ok) {
                  setNoteDraft("");
                  toast.success("Note added");
                  router.refresh();
                } else toast.error(json.error?.message ?? "Failed");
              })
            }
          >
            Add note
          </AdminButton>
          <ul className="space-y-2 text-sm">
            {notes.map((note) => (
              <li key={note.id} className="rounded-lg bg-[var(--admin-surface-muted)] px-3 py-2">
                <p className="whitespace-pre-wrap">{note.content}</p>
                <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">{formatHotelDateTime(new Date(note.createdAt))}</p>
              </li>
            ))}
          </ul>
        </AdminCardBody>
      </AdminCard>

      <AdminCard>
        <AdminCardHeader>
          <h3 className="text-sm font-semibold">Follow-ups</h3>
        </AdminCardHeader>
        <AdminCardBody className="space-y-3">
          <FollowUpCreator followTitle={followTitle} followDue={followDue} setFollowTitle={setFollowTitle} setFollowDue={setFollowDue} enquiry={enquiry} router={router} />
          <ul className="space-y-2 text-sm">
            {followUps.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--admin-border)] px-3 py-2">
                <span>
                  {f.title} · {formatHotelDateTime(new Date(f.dueAt))} · {f.status}
                </span>
                {f.status === "PENDING" ? (
                  <AdminButton
                    size="sm"
                    onClick={() =>
                      fetch(`/api/admin/enquiries/follow-ups/${f.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ version: f.version, status: "COMPLETED" }),
                      }).then(() => {
                        toast.success("Follow-up completed");
                        router.refresh();
                      })
                    }
                  >
                    Complete
                  </AdminButton>
                ) : null}
              </li>
            ))}
          </ul>
        </AdminCardBody>
      </AdminCard>

      <AdminCard>
        <AdminCardHeader>
          <h3 className="text-sm font-semibold">Activity</h3>
        </AdminCardHeader>
        <AdminCardBody>
          <ul className="space-y-2 text-sm">
            <li className="text-[var(--admin-text-secondary)]">Received {formatHotelDateTime(new Date(enquiry.createdAt))}</li>
            {activities.map((a) => (
              <li key={a.id}>
                {a.action}
                {a.newStatus ? ` → ${a.newStatus}` : ""} · {formatHotelDateTime(new Date(a.createdAt))}
              </li>
            ))}
          </ul>
        </AdminCardBody>
      </AdminCard>

      {statusDialog && ["LOST", "CANCELLED", "SPAM"].includes(statusDialog.status) ? (
        <div className="max-w-md">
          <AdminInput value={closureReason} onChange={(e) => setClosureReason(e.target.value)} placeholder="Closure reason (required)" />
        </div>
      ) : null}
      <AdminConfirmDialog
        open={Boolean(statusDialog)}
        title="Change status"
        description={`Move enquiry to ${statusDialog?.status}?`}
        confirmLabel="Confirm"
        onOpenChange={() => setStatusDialog(null)}
        onConfirm={() => {
          if (!statusDialog) return;
          postJson(`/api/admin/enquiries/${enquiry.id}/status`, {
            version,
            status: statusDialog.status,
            closureReason: closureReason.trim() || null,
          }).then(() => {
            setStatusDialog(null);
            setClosureReason("");
            router.refresh();
          });
        }}
      />
    </div>
  );
}

function DetailInfoGrid({
  enquiry,
  canPii,
  staff,
  version,
  patchJson,
  putJson,
}: {
  enquiry: EnquiryDetailDto;
  canPii: boolean;
  staff: StaffOption[];
  version: number;
  patchJson: (path: string, body: unknown) => Promise<unknown>;
  putJson: (path: string, body: unknown) => Promise<unknown>;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <AdminCard>
        <AdminCardHeader>
          <h3 className="text-sm font-semibold">Guest</h3>
        </AdminCardHeader>
        <AdminCardBody className="text-sm">
          {canPii && enquiry.guest ? (
            <dl className="space-y-1">
              <div>
                <dt className="text-xs text-[var(--admin-text-secondary)]">Name</dt>
                <dd>{enquiry.guest.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--admin-text-secondary)]">Email</dt>
                <dd>{enquiry.guest.email ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--admin-text-secondary)]">Phone</dt>
                <dd>{enquiry.guest.phone ?? "—"}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-[var(--admin-text-secondary)]">Guest PII hidden for your role.</p>
          )}
        </AdminCardBody>
      </AdminCard>
      <AdminCard>
        <AdminCardHeader>
          <h3 className="text-sm font-semibold">Accommodation</h3>
        </AdminCardHeader>
        <AdminCardBody className="text-sm space-y-1">
          <p>Room: {enquiry.roomTitle ?? "—"}</p>
          <p>
            Dates: {enquiry.checkIn} → {enquiry.checkOut} · {enquiry.guests} guest(s)
          </p>
          <p>Channel: {enquiry.channel}</p>
          <p>Locale: {enquiry.locale}</p>
        </AdminCardBody>
      </AdminCard>
      <AdminCard>
        <AdminCardHeader>
          <h3 className="text-sm font-semibold">Management</h3>
        </AdminCardHeader>
        <AdminCardBody className="space-y-3 text-sm">
          <label className="block">
            <span className="text-xs text-[var(--admin-text-secondary)]">Priority</span>
            <select
              className="mt-1 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-2"
              value={enquiry.crm.priority}
              onChange={(e) => patchJson(`/api/admin/enquiries/${enquiry.id}`, { version, priority: e.target.value })}
            >
              {ENQUIRY_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-[var(--admin-text-secondary)]">Assigned staff</span>
            <select
              className="mt-1 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-2"
              value={enquiry.crm.assignedStaffId ?? ""}
              onChange={(e) =>
                putJson(`/api/admin/enquiries/${enquiry.id}/assignment`, {
                  version,
                  assignedStaffId: e.target.value || null,
                })
              }
            >
              <option value="">Unassigned</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <p>
            <Link href="/admin/enquiries" className="text-[var(--admin-primary)] hover:underline">
              ← Back to inbox
            </Link>
          </p>
        </AdminCardBody>
      </AdminCard>
    </div>
  );
}

function FollowUpCreator({
  followTitle,
  followDue,
  setFollowTitle,
  setFollowDue,
  enquiry,
  router,
}: {
  followTitle: string;
  followDue: string;
  setFollowTitle: (v: string) => void;
  setFollowDue: (v: string) => void;
  enquiry: EnquiryDetailDto;
  router: ReturnType<typeof useRouter>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <AdminInput value={followTitle} onChange={(e) => setFollowTitle(e.target.value)} placeholder="Follow-up title" />
      <AdminInput type="datetime-local" value={followDue} onChange={(e) => setFollowDue(e.target.value)} />
      <AdminButton
        size="sm"
        disabled={!followTitle.trim() || !followDue}
        onClick={() =>
          fetch(`/api/admin/enquiries/${enquiry.id}/follow-ups`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: followTitle.trim(), dueAt: new Date(followDue).toISOString() }),
          }).then(async (res) => {
            const json = await res.json();
            if (json.ok) {
              toast.success("Follow-up scheduled");
              setFollowTitle("");
              setFollowDue("");
              router.refresh();
            } else toast.error(json.error?.message ?? "Failed");
          })
        }
      >
        Schedule
      </AdminButton>
    </div>
  );
}