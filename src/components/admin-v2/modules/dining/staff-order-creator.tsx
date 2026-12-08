"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AdminDialog } from "@/components/admin-v2/dialogs/admin-dialog";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { cloudinaryImageUrl } from "@/lib/media/cloudinary-client";

export type StaffMenuOptionGroup = {
  id: string;
  nameEn: string;
  required: boolean;
  choices: { id: string; nameEn: string; priceDelta: number }[];
};

export type StaffMenuItem = {
  id: string;
  nameEn: string;
  price: number;
  currency: string;
  category: "food" | "drink";
  image: string | null;
  orderable: boolean;
  optionGroups: StaffMenuOptionGroup[];
};

type ActiveSession = {
  _id: string;
  tableId: string;
  guestCount: number;
  guestDisplayName?: string;
};

type CartSelection = { groupId: string; choiceId: string; label: string; priceDelta: number };

type CartLine = {
  lineKey: string;
  menuItemId: string;
  nameEn: string;
  quantity: number;
  unitPrice: number;
  selections: CartSelection[];
};

function unitPriceForItem(item: StaffMenuItem, selections: CartSelection[]) {
  return item.price + selections.reduce((sum, row) => sum + row.priceDelta, 0);
}

function lineKey(menuItemId: string, selections: CartSelection[]) {
  const sig = selections
    .map((s) => `${s.groupId}:${s.choiceId}`)
    .sort()
    .join("|");
  return `${menuItemId}#${sig}`;
}

export function StaffOrderCreator({ menuItems }: { menuItems: StaffMenuItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [category, setCategory] = useState<"all" | "food" | "drink">("all");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [modifierItem, setModifierItem] = useState<StaffMenuItem | null>(null);
  const [modifierChoices, setModifierChoices] = useState<Record<string, string>>({});

  const loadSessions = useCallback(async () => {
    const res = await fetch("/api/admin/dining/sessions");
    const json = await res.json();
    if (json.ok) {
      const rows = json.data.items as ActiveSession[];
      setSessions(rows);
      const firstId = rows[0]?._id;
      if (firstId) setSessionId(String(firstId));
    }
  }, []);

  const filteredMenu = useMemo(() => {
    return menuItems.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (query && !item.nameEn.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [menuItems, category, query]);

  const cartTotal = useMemo(() => cart.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0), [cart]);

  function commitLine(item: StaffMenuItem, selections: CartSelection[]) {
    const unit = unitPriceForItem(item, selections);
    const key = lineKey(item.id, selections);
    setCart((prev) => {
      const existing = prev.find((line) => line.lineKey === key);
      if (existing) {
        return prev.map((line) => (line.lineKey === key ? { ...line, quantity: line.quantity + 1 } : line));
      }
      return [
        ...prev,
        {
          lineKey: key,
          menuItemId: item.id,
          nameEn: item.nameEn,
          quantity: 1,
          unitPrice: unit,
          selections,
        },
      ];
    });
  }

  function beginAdd(item: StaffMenuItem) {
    if (!item.orderable) {
      toast.error("This item is temporarily unavailable.");
      return;
    }
    if (item.optionGroups.length === 0) {
      commitLine(item, []);
      return;
    }
    setModifierItem(item);
    setModifierChoices({});
  }

  function confirmModifiers() {
    if (!modifierItem) return;
    const selections: CartSelection[] = [];
    for (const group of modifierItem.optionGroups) {
      const choiceId = modifierChoices[group.id];
      if (group.required && !choiceId) {
        toast.error(`Choose ${group.nameEn}.`);
        return;
      }
      if (!choiceId) continue;
      const choice = group.choices.find((entry) => entry.id === choiceId);
      if (!choice) {
        toast.error("Invalid option selection.");
        return;
      }
      selections.push({
        groupId: group.id,
        choiceId: choice.id,
        label: choice.nameEn,
        priceDelta: choice.priceDelta,
      });
    }
    commitLine(modifierItem, selections);
    setModifierItem(null);
    setModifierChoices({});
  }

  async function submit() {
    if (!sessionId) {
      toast.error("Choose an active seating session.");
      return;
    }
    if (cart.length === 0) {
      toast.error("Add at least one item.");
      return;
    }
    setBusy(true);
    const res = await fetch("/api/admin/dining/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tableSessionId: sessionId,
        idempotencyKey,
        notes,
        items: cart.map((line) => ({
          menuItemId: line.menuItemId,
          quantity: line.quantity,
          selections: line.selections.map((s) => ({ groupId: s.groupId, choiceId: s.choiceId })),
        })),
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Order failed");
      return;
    }
    toast.success(`Order ${json.data.code} sent to kitchen`);
    setOpen(false);
    setCart([]);
    setNotes("");
    router.refresh();
  }

  return (
    <>
      <AdminButton
        type="button"
        size="sm"
        onClick={() => {
          setOpen(true);
          void loadSessions();
        }}
      >
        New staff order
      </AdminButton>
      <AdminDialog open={open} onOpenChange={setOpen} title="Staff order" className="max-w-4xl w-[min(100vw-1rem,56rem)]">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-sm">
              Active seating session
              <select
                className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
              >
                <option value="">Select session</option>
                {sessions.map((s) => (
                  <option key={s._id} value={String(s._id)}>
                    Table {s.tableId.slice(-4)} · {s.guestDisplayName ?? `${s.guestCount} guests`}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              {(["all", "food", "drink"] as const).map((value) => (
                <AdminButton
                  key={value}
                  type="button"
                  size="sm"
                  variant={category === value ? "primary" : "secondary"}
                  onClick={() => setCategory(value)}
                >
                  {value}
                </AdminButton>
              ))}
            </div>
            <AdminInput placeholder="Search menu…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <ul className="max-h-[40vh] space-y-2 overflow-y-auto">
              {filteredMenu.map((item) => (
                <li key={item.id} className="flex items-center gap-3 rounded-lg border p-2">
                  <ItemThumb image={item.image} name={item.nameEn} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.nameEn}</p>
                    <p className="text-xs text-[var(--admin-text-secondary)]">
                      {item.currency} {item.price}
                      {item.optionGroups.length ? " · options" : ""}
                      {item.orderable ? "" : " · Sold out"}
                    </p>
                  </div>
                  <AdminButton type="button" size="sm" disabled={!item.orderable} onClick={() => beginAdd(item)}>
                    Add
                  </AdminButton>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3 rounded-lg border p-3">
            <h3 className="text-sm font-semibold">Order summary</h3>
            <ul className="space-y-2 text-sm">
              {cart.length === 0 ? <li className="text-[var(--admin-text-secondary)]">No items yet.</li> : null}
              {cart.map((line) => (
                <li key={line.lineKey} className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    {line.quantity}× {line.nameEn}
                    {line.selections.length ? (
                      <span className="block text-xs text-[var(--admin-text-secondary)]">
                        {line.selections.map((s) => s.label).join(", ")}
                      </span>
                    ) : null}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <span>{(line.unitPrice * line.quantity).toFixed(2)}</span>
                    <AdminButton
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setCart((prev) => prev.filter((entry) => entry.lineKey !== line.lineKey))}
                    >
                      Remove
                    </AdminButton>
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-sm font-semibold">Total (server-validated): {cartTotal.toFixed(2)}</p>
            <AdminInput placeholder="Preparation notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <AdminLoadingButton type="button" loading={busy} onClick={submit}>
              Submit to kitchen
            </AdminLoadingButton>
          </div>
        </div>
      </AdminDialog>
      <AdminDialog
        open={!!modifierItem}
        onOpenChange={(next) => {
          if (!next) {
            setModifierItem(null);
            setModifierChoices({});
          }
        }}
        title={modifierItem ? `Options — ${modifierItem.nameEn}` : "Options"}
      >
        {modifierItem ? (
          <div className="space-y-3">
            {modifierItem.optionGroups.map((group) => (
              <label key={group.id} className="block text-sm">
                {group.nameEn}
                {group.required ? " *" : ""}
                <select
                  className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
                  value={modifierChoices[group.id] ?? ""}
                  onChange={(e) =>
                    setModifierChoices((prev) => ({ ...prev, [group.id]: e.target.value }))
                  }
                >
                  <option value="">{group.required ? "Select…" : "None"}</option>
                  {group.choices.map((choice) => (
                    <option key={choice.id} value={choice.id}>
                      {choice.nameEn}
                      {choice.priceDelta ? ` (+${choice.priceDelta})` : ""}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <AdminButton type="button" onClick={confirmModifiers}>
              Add to order
            </AdminButton>
          </div>
        ) : null}
      </AdminDialog>
    </>
  );
}

function ItemThumb({ image, name }: { image: string | null; name: string }) {
  const src =
    image && image.startsWith("/")
      ? image
      : image && !image.startsWith("http")
        ? cloudinaryImageUrl(image, 96)
        : image ?? null;
  if (!src) {
    return (
      <span className="flex h-12 w-12 items-center justify-center rounded bg-[var(--admin-surface-muted)] text-xs" aria-hidden>
        —
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- admin uses existing site / Cloudinary paths only
    <img src={src} alt={name} className="h-12 w-12 rounded object-cover" width={48} height={48} />
  );
}