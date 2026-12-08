"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { resolveMenuImage } from "@/lib/dining/resolve-menu-image";
import { cloudinaryImageUrl } from "@/lib/media/cloudinary-client";
import { ALLOWED_IMAGE_FORMATS, MAX_IMAGE_BYTES } from "@/lib/media/policy";
import { AdminImagePicker } from "@/components/admin-v2/media/admin-image-picker";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminFieldError } from "@/components/admin-v2/forms/admin-field-error";

const ACCEPT_MIME = "image/jpeg,image/png,image/webp,image/avif";
const FORMAT_HINT = ALLOWED_IMAGE_FORMATS.map((f) => f.toUpperCase()).join(", ");
const MAX_MB = MAX_IMAGE_BYTES / (1024 * 1024);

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

function isAllowedImageFile(file: File): boolean {
  if (file.type && ACCEPT_MIME.split(",").includes(file.type)) return true;
  const ext = file.name.split(".").pop()?.toLowerCase();
  return ext ? (ALLOWED_IMAGE_FORMATS as readonly string[]).includes(ext) : false;
}

async function uploadRestaurantImage(file: File, onProgress?: (percent: number) => void) {
  const signRes = await fetch("/api/admin/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category: "restaurant", resourceType: "image" }),
  });
  const signed = await signRes.json();
  if (!signed.ok) throw new Error(signed.error?.message ?? "Could not start upload.");
  if (file.size > signed.data.maxBytes) throw new Error(`File is larger than ${MAX_MB} MB.`);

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
      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      };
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
  onUploadingChange,
  error,
}: {
  sortOrder: number;
  value: string;
  onChange: (next: string) => void;
  library: LibraryImage[];
  onUploadingChange?: (uploading: boolean) => void;
  error?: string;
}) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const libraryPublicId =
    value && !value.startsWith("/") && !value.startsWith("http")
      ? library.find((i) => i.publicId === value || i.secureUrl === value || i.url === value)?.publicId ?? null
      : null;

  const savedPreview = useMemo(() => previewSrc(value, sortOrder, library), [value, sortOrder, library]);
  const displaySrc = localPreview ?? savedPreview;
  const hasCustomImage = Boolean(value.trim() || localPreview);

  useEffect(() => {
    onUploadingChange?.(uploading);
  }, [uploading, onUploadingChange]);

  useEffect(() => {
    return () => {
      if (localPreview?.startsWith("blob:")) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const processFile = useCallback(
    async (file: File) => {
      setUploadError(null);
      if (!isAllowedImageFile(file)) {
        const message = `Use ${FORMAT_HINT}.`;
        setUploadError(message);
        toast.error(message);
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        const message = `Image must be ${MAX_MB} MB or smaller.`;
        setUploadError(message);
        toast.error(message);
        return;
      }

      if (localPreview?.startsWith("blob:")) URL.revokeObjectURL(localPreview);
      setLocalPreview(URL.createObjectURL(file));
      setUploading(true);
      setUploadProgress(0);
      try {
        const url = await uploadRestaurantImage(file, setUploadProgress);
        onChange(url);
        setLocalPreview(null);
        toast.success("Image uploaded");
      } catch (err) {
        const message = err instanceof Error ? err.message : "Upload failed.";
        setUploadError(message);
        toast.error(message);
        setLocalPreview(null);
      } finally {
        setUploading(false);
        setUploadProgress(0);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [localPreview, onChange],
  );

  function onDrop(event: React.DragEvent) {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  function removeImage() {
    if (localPreview?.startsWith("blob:")) URL.revokeObjectURL(localPreview);
    setLocalPreview(null);
    setUploadError(null);
    onChange("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[var(--admin-surface-muted)] ring-1 ring-[var(--admin-border)] lg:max-w-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={displaySrc} alt="" className="h-full w-full object-cover" />
          {uploading ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[var(--admin-surface)]/85 px-4">
              <p className="text-sm font-medium text-[var(--admin-text-primary)]">Uploading… {uploadProgress}%</p>
              <div className="h-2 w-full max-w-[200px] overflow-hidden rounded-full bg-[var(--admin-border)]">
                <div
                  className="h-full rounded-full bg-[var(--admin-primary)] transition-[width]"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragEnter={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              if (e.currentTarget.contains(e.relatedTarget as Node)) return;
              setDragOver(false);
            }}
            onDrop={onDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
              dragOver
                ? "border-[var(--admin-primary)] bg-[var(--admin-primary)]/5"
                : "border-[var(--admin-border)] bg-[var(--admin-surface-muted)] hover:border-[var(--admin-primary)]/50"
            } ${uploading ? "pointer-events-none opacity-60" : ""}`}
          >
            <p className="text-sm font-medium text-[var(--admin-text-primary)]">Drag and drop a photo here</p>
            <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">or click to browse your device</p>
            <p className="mt-3 text-xs text-[var(--admin-text-secondary)]">
              {FORMAT_HINT} · up to {MAX_MB} MB
            </p>
          </div>
          <input
            ref={fileInputRef}
            id={inputId}
            type="file"
            accept={ACCEPT_MIME}
            className="sr-only"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <AdminButton
              type="button"
              size="sm"
              variant="secondary"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {hasCustomImage ? "Replace image" : "Browse files"}
            </AdminButton>
            {hasCustomImage ? (
              <AdminButton type="button" size="sm" variant="ghost" disabled={uploading} onClick={removeImage}>
                Remove image
              </AdminButton>
            ) : null}
          </div>
          {uploadError ? <AdminFieldError message={uploadError} /> : null}
          {error ? <AdminFieldError message={error} /> : null}
          <p className="text-xs text-[var(--admin-text-secondary)]">
            {value.trim()
              ? "This dish uses your custom photo on the public menu."
              : "No custom photo — guests see the default image for this display order until you upload one."}
          </p>
        </div>
      </div>

      <details className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium text-[var(--admin-text-primary)]">
          Or use an existing image
        </summary>
        <div className="mt-4 space-y-4 border-t border-[var(--admin-border)] pt-4">
          <AdminImagePicker
            label="Media library"
            library={library}
            value={libraryPublicId}
            onChange={(publicId) => {
              if (!publicId) return;
              setUploadError(null);
              if (localPreview?.startsWith("blob:")) URL.revokeObjectURL(localPreview);
              setLocalPreview(null);
              const item = library.find((i) => i.publicId === publicId);
              onChange(item?.secureUrl ?? item?.url ?? cloudinaryImageUrl(publicId, 1200));
            }}
            name="menuLibrary"
          />
          <FieldLabel
            label="Site path or HTTPS URL"
            hint="Example: /foods/plated-seared-fish.webp or a full https:// link."
          >
            <AdminInput
              value={value}
              onChange={(e) => {
                setUploadError(null);
                if (localPreview?.startsWith("blob:")) URL.revokeObjectURL(localPreview);
                setLocalPreview(null);
                onChange(e.target.value);
              }}
              placeholder="/foods/example.webp"
              aria-invalid={Boolean(error)}
            />
          </FieldLabel>
        </div>
      </details>
    </div>
  );
}

function FieldLabel({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-[var(--admin-text-primary)]">{label}</span>
      {hint ? <span className="block text-xs text-[var(--admin-text-secondary)]">{hint}</span> : null}
      {children}
    </label>
  );
}