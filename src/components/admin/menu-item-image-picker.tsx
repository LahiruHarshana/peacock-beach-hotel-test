"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { resolveMenuImage } from "@/lib/dining/resolve-menu-image";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function previewUrl(image: string, sortOrder: number) {
  const trimmed = image.trim();
  if (trimmed) {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
    const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    return encodeURI(path);
  }
  return encodeURI(resolveMenuImage(null, sortOrder));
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

  const cloudBody = await new Promise<{ public_id?: string; error?: { message?: string } }>((resolve, reject) => {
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
  });
  if (!cloudBody.public_id) throw new Error(cloudBody.error?.message ?? "Upload rejected.");

  const complete = await fetch("/api/admin/uploads/complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicId: cloudBody.public_id, resourceType: "image", category: "restaurant" }),
  });
  const verified = await complete.json();
  if (!verified.ok) throw new Error(verified.error?.message ?? "Could not verify upload.");
  return verified.data.secureUrl as string;
}

type Props = {
  sortOrder: number;
  initialImage?: string | null;
  name?: string;
};

export function MenuItemImagePicker({ sortOrder, initialImage = "", name = "image" }: Props) {
  const [image, setImage] = useState(initialImage ?? "");
  const [sort, setSort] = useState(sortOrder);
  const [uploading, setUploading] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  useEffect(() => {
    setSort(sortOrder);
  }, [sortOrder]);

  const displaySrc = localPreview ?? previewUrl(image, sort);

  const hint = useMemo(() => {
    if (image.trim()) return "Saved image path or URL";
    return "No custom image — public menu uses the default photo for this sort order.";
  }, [image]);

  async function onFileChange(file: File | null) {
    if (!file) return;
    setLocalPreview(URL.createObjectURL(file));
    setUploading(true);
    try {
      const url = await uploadRestaurantImage(file);
      setImage(url);
      setLocalPreview(url);
      toast.success("Image uploaded");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed.";
      toast.error(message);
      setLocalPreview(null);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-stone/80 bg-ivory/60 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="relative aspect-[4/3] w-full max-w-[220px] overflow-hidden rounded-xl bg-greige ring-1 ring-mocha/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={displaySrc} alt="" className="h-full w-full object-cover" />
          {uploading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-ivory/80 text-xs uppercase tracking-wider text-mocha/70">
              Uploading…
            </div>
          ) : null}
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-xs leading-5 text-mocha/70">{hint}</p>
          <div>
            <Label htmlFor={`${name}-file`} className="text-[0.65rem] uppercase tracking-[0.12rem] text-mocha/75">
              Photo from your device
            </Label>
            <Input
              id={`${name}-file`}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="mt-1.5"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                void onFileChange(file);
              }}
            />
          </div>
          <div>
            <Label htmlFor={`${name}-path`} className="text-[0.65rem] uppercase tracking-[0.12rem] text-mocha/75">
              Or image path / URL
            </Label>
            <Input
              id={`${name}-path`}
              name={name}
              value={image}
              onChange={(event) => {
                setImage(event.target.value);
                setLocalPreview(null);
              }}
              placeholder="/foods/food2.webp"
              className="mt-1.5 font-mono text-xs"
            />
          </div>
          {image ? (
            <Button type="button" variant="secondary" className="h-9 text-xs" onClick={() => { setImage(""); setLocalPreview(null); }}>
              Clear image
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}