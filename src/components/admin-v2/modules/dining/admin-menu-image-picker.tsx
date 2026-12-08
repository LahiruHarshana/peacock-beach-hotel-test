"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { resolveMenuImage } from "@/lib/dining/resolve-menu-image";
import { cloudinaryImageUrl } from "@/lib/media/cloudinary-client";
import { AdminImagePicker } from "@/components/admin-v2/media/admin-image-picker";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

type LibraryImage = { publicId: string; url?: string; secureUrl?: string };

function previewSrc(image: string, sortOrder: number, library: LibraryImage[]) {
  const trimmed = image.trim();
  if (!trimmed) return resolveMenuImage(null, sortOrder);
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  if (trimmed.startsWith("/")) return encodeURI(trimmed);
  const fromLib = library.find((i) => i.publicId === trimmed);
  if (fromLib?.secureUrl) return fromLib.secureUrl;
  if (fromLib?.url) return fromLib.url;
  return cloudinaryImageUrl(trimmed, 600);
}

async function uploadRestaurantImage(file: File) {
  const signRes = await fetch("/api/admin/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category: "restaurant", resourceType: "image" }),
  });
  const signed = await signRes.json();
  if (!signed.ok) throw new Error(signed.error?.message ?? "Could not start upload.");
  if (file.size > signed.data.maxBytes) throw new Error("File is larger than 8 MB.");

  const body = new FormData();
  body.append("file", file);
  body.append("api_key", signed.data.apiKey);
  body.append("timestamp", String(signed.data.timestamp));
  body.append("signature", signed.data.signature);
  body.append("folder", signed.data.folder);
  body.append("allowed_formats", signed.data.allowedFormats);

  const cloudBody = await new Promise<{ public_id?: string; secure_url?: string; error?: { message?: string } }>(
    (resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `https://api.cloudinary.com/v1_1/${signed.data.cloudName}/image/upload`);
      xhr.onload = () => {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error("Upload response was not valid."));
        }
      };
      xhr.onerror = () => reject(new Error("Upload failed."));
      xhr.send(body);
    },
  );
  if (!cloudBody.public_id) throw new Error(cloudBody.error?.message ?? "Upload rejected.");

  const complete = await fetch("/api/admin/uploads/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicId: cloudBody.public_id, resourceType: "image", category: "restaurant" }),
  });
  const verified = await complete.json();
  if (!verified.ok) throw new Error(verified.error?.message ?? "Could not verify upload.");
  return (verified.data.secureUrl as string) || cloudBody.secure_url || cloudinaryImageUrl(cloudBody.public_id, 1200);
}

export function AdminMenuImagePicker({
  sortOrder,
  value,
  onChange,
  library,
}: {
  sortOrder: number;
  value: string;
  onChange: (next: string) => void;
  library: LibraryImage[];
}) {
  const [uploading, setUploading] = useState(false);
  const displaySrc = useMemo(() => previewSrc(value, sortOrder, library), [value, sortOrder, library]);

  const libraryPublicId =
    value && !value.startsWith("/") && !value.startsWith("http")
      ? library.find((i) => i.publicId === value || i.secureUrl === value || i.url === value)?.publicId ?? null
      : null;

  return (
    <div className="space-y-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={displaySrc} alt="" className="h-40 w-full max-w-sm rounded-lg object-cover ring-1 ring-[var(--admin-border)]" />
      <p className="text-xs text-[var(--admin-text-secondary)]">
        {value.trim() ? "Custom image for this dish" : "No custom image — public menu uses the default photo for this sort order."}
      </p>
      <AdminImagePicker
        label="Choose from media library"
        library={library}
        value={libraryPublicId}
        onChange={(publicId) => {
          if (!publicId) return;
          const item = library.find((i) => i.publicId === publicId);
          onChange(item?.secureUrl ?? item?.url ?? cloudinaryImageUrl(publicId, 1200));
        }}
        name="menuLibrary"
      />
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Image path or HTTPS URL</span>
        <AdminInput
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/foods/plated-seared-fish.webp or https://…"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <label className="inline-flex">
          <span className="sr-only">Upload image file</span>
          <AdminInput
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setUploading(true);
              void uploadRestaurantImage(file)
                .then((url) => {
                  onChange(url);
                  toast.success("Image uploaded");
                })
                .catch((err) => toast.error(err instanceof Error ? err.message : "Upload failed"))
                .finally(() => setUploading(false));
            }}
          />
        </label>
        {value ? (
          <AdminButton type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
            Clear image
          </AdminButton>
        ) : null}
        {uploading ? <AdminLoadingButton type="button" loading size="sm">Uploading</AdminLoadingButton> : null}
      </div>
    </div>
  );
}