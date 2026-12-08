"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { toast } from "sonner";

type KitchenTicket = {
  id: string;
  code: string;
  version: number;
  status: string;
  items: Array<{ name: string; quantity: number; selections: string[] }>;
  receivedAt: string;
  notes: string;
};

type KitchenPayload = {
  refreshedAt: string;
  polling: boolean;
  queue: { received: KitchenTicket[]; preparing: KitchenTicket[]; ready: KitchenTicket[] };
};

const POLL_MS = 20_000;

export function KitchenDisplayWorkspace() {
  const [data, setData] = useState<KitchenPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inflight = useRef(false);
  const visible = useRef(true);

  const refresh = useCallback(async () => {
    if (!visible.current || inflight.current) return;
    inflight.current = true;
    setError(null);
    try {
      const res = await fetch("/api/admin/dining/kitchen");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Kitchen feed failed");
      setData(json.data as KitchenPayload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kitchen feed failed");
    } finally {
      inflight.current = false;
    }
  }, []);

  useEffect(() => {
    const onVis = () => {
      visible.current = document.visibilityState === "visible";
      if (visible.current) void refresh();
    };
    document.addEventListener("visibilitychange", onVis);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial client fetch
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refresh]);

  async function advance(id: string, status: string, version: number) {
    const res = await fetch(`/api/admin/dining/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, version }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json?.error?.message ?? "Status update failed");
      return;
    }
    await refresh();
  }

  if (!data && !error) return <p className="text-sm">Loading kitchen queue…</p>;

  return (
    <div className="space-y-6">
      <KitchenPollHeader
        refreshedAt={data?.refreshedAt}
        error={error}
        onRetry={() => void refresh()}
        polling={data?.polling ?? true}
      />
      {(["received", "preparing", "ready"] as const).map((bucket) => (
        <section key={bucket}>
          <h2 className="text-lg font-semibold capitalize">{bucket}</h2>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {(data?.queue[bucket] ?? []).map((ticket) => (
              <article key={ticket.id} className="rounded-xl border border-[var(--admin-border)] p-4 text-base">
                <KitchenTicketHeader ticket={ticket} />
                <ul className="mt-2 text-sm">
                  {ticket.items.map((item, idx) => (
                    <li key={idx}>
                      {item.quantity}× {item.name}
                      {item.selections.length ? ` (${item.selections.join(", ")})` : ""}
                    </li>
                  ))}
                </ul>
                {ticket.notes ? <p className="mt-2 text-xs text-[var(--admin-text-secondary)]">Note: {ticket.notes}</p> : null}
                <KitchenTicketActions id={ticket.id} version={ticket.version} status={ticket.status} onAdvance={advance} />
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function KitchenPollHeader({
  refreshedAt,
  error,
  onRetry,
  polling,
}: {
  refreshedAt?: string;
  error: string | null;
  onRetry: () => void;
  polling: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--admin-text-secondary)]">
      {polling ? <span>Polling refresh (~{POLL_MS / 1000}s)</span> : null}
      {refreshedAt ? <span>Last refreshed: {new Date(refreshedAt).toLocaleTimeString()}</span> : null}
      <AdminButton type="button" size="sm" variant="secondary" onClick={onRetry}>
        Retry
      </AdminButton>
      {error ? <span className="text-[var(--admin-error)]">{error}</span> : null}
    </div>
  );
}

function KitchenTicketHeader({ ticket }: { ticket: KitchenTicket }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="font-mono text-lg font-semibold">{ticket.code}</p>
      <AdminStatusBadge status={ticket.status} />
    </div>
  );
}

function KitchenTicketActions({
  id,
  version,
  status,
  onAdvance,
}: {
  id: string;
  version: number;
  status: string;
  onAdvance: (id: string, status: string, version: number) => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {status === "RECEIVED" ? (
        <AdminButton type="button" size="sm" onClick={() => onAdvance(id, "PREPARING", version)}>
          Start preparing
        </AdminButton>
      ) : null}
      {status === "PREPARING" ? (
        <AdminButton type="button" size="sm" onClick={() => onAdvance(id, "READY", version)}>
          Mark ready
        </AdminButton>
      ) : null}
    </div>
  );
}