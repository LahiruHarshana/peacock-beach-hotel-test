"use client";

import { useState } from "react";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminSharedMediaPicker } from "@/components/admin-v2/media/admin-shared-media-picker";

type LibraryImage = { publicId: string; url?: string; secureUrl?: string };

export function AdminImagePicker({
  label,
  value,
  onChange,
  library,
  name,
  category = "general",
  readOnly,
}: {
  label: string;
  value: string | null;
  onChange: (publicId: string | null) => void;
  library: LibraryImage[];
  name?: string;
  category?: "rooms" | "events" | "restaurant" | "general";
  readOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const preview =
    (value && library.find((i) => i.publicId === value)?.url) ||
    (value && library.find((i) => i.publicId === value)?.secureUrl) ||
    null;

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-[var(--admin-text-primary)]">{label}</label>
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" className="h-32 w-full max-w-xs rounded-lg object-cover ring-1 ring-[var(--admin-border)]" />
      ) : null}
      <AdminInput
        name={name}
        list={`${name ?? "image"}-options`}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value.trim() || null)}
        placeholder="Cloudinary public ID"
        readOnly={readOnly}
      />
      {!readOnly ? (
        <div className="flex flex-wrap gap-2">
          <AdminButton type="button" size="sm" variant="secondary" onClick={() => setOpen(true)}>
            Browse library
          </AdminButton>
          {value ? (
            <AdminButton type="button" size="sm" variant="secondary" onClick={() => onChange(null)}>
              Clear
            </AdminButton>
          ) : null}
        </div>
      ) : null}
      <datalist id={`${name ?? "image"}-options`}>
        {library.map((item) => (
          <option key={item.publicId} value={item.publicId} />
        ))}
      </datalist>
      <AdminSharedMediaPicker open={open} onOpenChange={setOpen} value={value} onSelect={onChange} category={category} />
    </div>
  );
}