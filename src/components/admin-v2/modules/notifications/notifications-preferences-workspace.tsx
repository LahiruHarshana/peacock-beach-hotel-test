"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";

const CATEGORIES = ["enquiry", "reservation", "order", "content", "media", "staff", "security", "reminder"] as const;

export function NotificationsPreferencesWorkspace() {
  const [version, setVersion] = useState(1);
  const [categories, setCategories] = useState<Record<string, { inApp: boolean }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/notifications/preferences");
    const json = await res.json();
    if (!json.ok) {
      toast.error(json.error?.message ?? "Failed to load preferences");
      setLoading(false);
      return;
    }
    setVersion(json.data.version);
    const next: Record<string, { inApp: boolean }> = {};
    for (const cat of CATEGORIES) {
      const row = json.data.categories?.[cat];
      next[cat] = { inApp: row?.inApp !== false };
    }
    setCategories(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const save = async () => {
    setSaving(true);
    const res = await fetch("/api/admin/notifications/preferences", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        version,
        categories: Object.fromEntries(
          Object.entries(categories).map(([k, v]) => [k, { inApp: v.inApp, email: false }]),
        ),
      }),
    });
    const json = await res.json();
    setSaving(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Could not save preferences");
      if (res.status === 409) void load();
      return;
    }
    setVersion(json.data.version);
    toast.success("Preferences saved");
  };

  return (
    <AdminCard>
      <AdminCardBody className="space-y-4">
        <p className="text-sm text-[var(--admin-text-secondary)]">
          Control in-app notifications by category. Mandatory security alerts cannot be disabled.
        </p>
        {loading ? <p className="text-sm">Loading…</p> : null}
        <ul className="space-y-3">
          {CATEGORIES.map((cat) => (
            <li key={cat} className="flex items-center justify-between gap-4">
              <span className="text-sm capitalize text-[var(--admin-text-primary)]">{cat}</span>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={categories[cat]?.inApp !== false}
                  disabled={cat === "security"}
                  onChange={(e) =>
                    setCategories((prev) => ({ ...prev, [cat]: { inApp: e.target.checked } }))
                  }
                />
                In-app
              </label>
            </li>
          ))}
        </ul>
        <AdminButton type="button" variant="primary" disabled={saving || loading} onClick={() => void save()}>
          Save preferences
        </AdminButton>
      </AdminCardBody>
    </AdminCard>
  );
}