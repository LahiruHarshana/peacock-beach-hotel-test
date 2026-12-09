"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { MediaUploader } from "@/components/admin/media-uploader";
import { AdminBilingualField } from "@/components/admin-v2/forms/admin-bilingual-field";
import { AdminFormSection } from "@/components/admin-v2/forms/admin-form-section";
import { AdminStickyFormFooter } from "@/components/admin-v2/forms/admin-sticky-form-footer";
import { AdminUnsavedChangesGuard } from "@/components/admin-v2/forms/admin-unsaved-changes-guard";
import { AdminValidationSummary } from "@/components/admin-v2/forms/admin-validation-summary";
import { AdminConfirmDialog } from "@/components/admin-v2/dialogs/admin-confirm-dialog";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { slugSchema } from "@/lib/validation/schemas";

type ImageDraft = { publicId: string; altEn: string; altRu: string; previewUrl?: string };

const roomFormSchema = z.object({
  slug: slugSchema,
  nameEn: z.string().trim().min(1),
  nameRu: z.string().trim(),
  descriptionEn: z.string().trim().min(1),
  descriptionRu: z.string().trim(),
  capacity: z.number().int().min(1).max(20),
  amenitiesText: z.string(),
  priceDisplay: z.string(),
  currency: z.string().length(3).optional().or(z.literal("")),
  sortOrder: z.number().int().min(0).max(999),
});

type RoomFormValues = z.infer<typeof roomFormSchema>;

type Props = {
  mode: "create" | "edit";
  initial?: {
    id?: string;
    version?: number;
    slug?: string;
    nameEn?: string;
    nameRu?: string;
    descriptionEn?: string;
    descriptionRu?: string;
    capacity?: number;
    amenities?: string[];
    images?: ImageDraft[];
    priceDisplay?: number | null;
    currency?: string;
    status?: "DRAFT" | "PUBLISHED";
    sortOrder?: number;
  };
};

export function RoomEditorV2({ mode, initial }: Props) {
  const router = useRouter();
  const [version, setVersion] = useState(initial?.version ?? 1);
  const [images, setImages] = useState<ImageDraft[]>(initial?.images ?? []);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const [busy, setBusy] = useState(false);

  const form = useForm<RoomFormValues>({
    defaultValues: {
      slug: initial?.slug ?? "",
      nameEn: initial?.nameEn ?? "",
      nameRu: initial?.nameRu ?? "",
      descriptionEn: initial?.descriptionEn ?? "",
      descriptionRu: initial?.descriptionRu ?? "",
      capacity: initial?.capacity ?? 2,
      amenitiesText: initial?.amenities?.join(", ") ?? "",
      priceDisplay: initial?.priceDisplay != null ? String(initial.priceDisplay) : "",
      currency: initial?.currency ?? "USD",
      sortOrder: initial?.sortOrder ?? 0,
    },
  });

  const dirty = form.formState.isDirty || images.length !== (initial?.images?.length ?? 0);

  function buildPayload(values: RoomFormValues) {
    const amenities = values.amenitiesText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const priceRaw = values.priceDisplay.trim();
    return {
      slug: values.slug,
      name: { en: values.nameEn, ru: values.nameRu || values.nameEn },
      description: { en: values.descriptionEn, ru: values.descriptionRu || values.descriptionEn },
      capacity: values.capacity,
      amenities,
      images: images.map((image, order) => ({
        publicId: image.publicId,
        alt: { en: image.altEn, ru: image.altRu || image.altEn },
        order,
      })),
      priceDisplay: priceRaw === "" ? null : Number(priceRaw),
      currency: (values.currency || "USD").toUpperCase().slice(0, 3),
      sortOrder: values.sortOrder,
      status: "DRAFT" as const,
    };
  }

  async function saveDraft(raw: RoomFormValues) {
    setBusy(true);
    setFieldErrors({});
    const parsed = roomFormSchema.safeParse(raw);
    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors as Record<string, string[]>);
      setBusy(false);
      return;
    }
    const values = parsed.data;
    try {
      const payload = buildPayload(values);
      const res =
        mode === "create"
          ? await fetch("/api/admin/rooms", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            })
          : await fetch(`/api/admin/rooms/${initial?.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...payload, version }),
            });
      const json = await res.json();
      if (!json.ok) {
        if (res.status === 409) {
          toast.error("This room was updated elsewhere. Refresh and try again.");
          router.refresh();
          return;
        }
        setFieldErrors(json.error?.fieldErrors ?? {});
        throw new Error(json.error?.message ?? "Save failed");
      }
      toast.success(mode === "create" ? "Draft created" : "Changes saved");
      form.reset(values);
      if (mode === "create") router.push(`/admin/rooms/${json.data.id}`);
      else {
        setVersion((v) => v + 1);
        router.refresh();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save room");
    } finally {
      setBusy(false);
    }
  }

  async function runPublish(values: RoomFormValues) {
    setConfirmPublish(false);
    setBusy(true);
    setFieldErrors({});
    try {
      const payload = buildPayload(values);
      const saved = await fetch(`/api/admin/rooms/${initial?.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, version }),
      });
      const savedJson = await saved.json();
      if (!savedJson.ok) {
        setFieldErrors(savedJson.error?.fieldErrors ?? {});
        throw new Error(savedJson.error?.message ?? "Save failed");
      }
      const nextVersion = version + 1;
      const pub = await fetch(`/api/admin/rooms/${initial?.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: nextVersion }),
      });
      const pubJson = await pub.json();
      if (!pubJson.ok) {
        setFieldErrors(pubJson.error?.fieldErrors ?? {});
        throw new Error(pubJson.error?.message ?? "Publish failed");
      }
      toast.success("Room published on the public website");
      setVersion((v) => v + 2);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to publish");
    } finally {
      setBusy(false);
    }
  }

  async function runUnpublish() {
    setConfirmUnpublish(false);
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/rooms/${initial?.id}/unpublish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version }),
      });
      const json = await response.json();
      if (!json.ok) throw new Error(json.error?.message ?? "Unpublish failed");
      toast.success("Room returned to draft");
      setVersion((v) => v + 1);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to unpublish");
    } finally {
      setBusy(false);
    }
  }

  function moveImage(index: number, dir: -1 | 1) {
    setImages((current) => {
      const next = [...current];
      const target = index + dir;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  // eslint-disable-next-line react-hooks/incompatible-library -- bilingual fields need live values
  const values = form.watch();

  return (
    <form className="max-w-3xl space-y-6 pb-24" onSubmit={form.handleSubmit(saveDraft)}>
      <AdminUnsavedChangesGuard dirty={dirty} />
      {initial?.status === "PUBLISHED" ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-[var(--admin-text-primary)]">
          This room is live on the public website. Saving updates visible guest content after publish rules pass.
        </p>
      ) : null}
      <AdminValidationSummary errors={fieldErrors} />
      <AdminFormSection title="General information" description="Slug is fixed after creation.">
        <label className="text-sm text-[var(--admin-text-secondary)]">
          Slug
          <AdminInput className="mt-1" {...form.register("slug")} disabled={mode === "edit"} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-[var(--admin-text-secondary)]">
            Display order
            <AdminInput type="number" min={0} max={999} className="mt-1" {...form.register("sortOrder", { valueAsNumber: true })} />
          </label>
        </div>
      </AdminFormSection>
      <AdminFormSection title="English & Russian content">
        <AdminBilingualField
          labelEn="Name (English)"
          labelRu="Name (Russian)"
          nameEn="nameEn"
          nameRu="nameRu"
          enValue={values.nameEn}
          ruValue={values.nameRu}
          onEnChange={(v) => form.setValue("nameEn", v, { shouldDirty: true })}
          onRuChange={(v) => form.setValue("nameRu", v, { shouldDirty: true })}
        />
        <AdminBilingualField
          labelEn="Description (English)"
          labelRu="Description (Russian)"
          nameEn="descriptionEn"
          nameRu="descriptionRu"
          enValue={values.descriptionEn}
          ruValue={values.descriptionRu}
          multiline
          onEnChange={(v) => form.setValue("descriptionEn", v, { shouldDirty: true })}
          onRuChange={(v) => form.setValue("descriptionRu", v, { shouldDirty: true })}
        />
      </AdminFormSection>
      <AdminFormSection title="Capacity & pricing">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-sm text-[var(--admin-text-secondary)]">
            Capacity
            <AdminInput type="number" min={1} max={20} className="mt-1" {...form.register("capacity", { valueAsNumber: true })} />
          </label>
          <label className="text-sm text-[var(--admin-text-secondary)]">
            Display price
            <AdminInput className="mt-1" {...form.register("priceDisplay")} />
          </label>
          <label className="text-sm text-[var(--admin-text-secondary)]">
            Currency
            <AdminInput maxLength={3} className="mt-1" {...form.register("currency")} />
          </label>
        </div>
        <label className="text-sm text-[var(--admin-text-secondary)]">
          Amenities (comma separated)
          <AdminInput className="mt-1" {...form.register("amenitiesText")} />
        </label>
      </AdminFormSection>
      <AdminFormSection title="Room images" description="Last image in the list is shown on the public rooms page.">
        <MediaUploader
          category="rooms"
          onUploaded={(asset) =>
            setImages((current) => [
              ...current,
              { publicId: asset.publicId, altEn: "", altRu: "", previewUrl: asset.secureUrl },
            ])
          }
        />
        <ul className="space-y-3">
          {images.map((image, index) => (
            <li key={image.publicId} className="rounded-lg border border-[var(--admin-border)] p-4">
              {image.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image.previewUrl} alt="" className="mb-3 h-40 w-full rounded-lg object-cover" />
              ) : null}
              <p className="text-xs text-[var(--admin-text-secondary)]">{image.publicId}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <AdminInput
                  aria-label="Alt EN"
                  value={image.altEn}
                  onChange={(e) =>
                    setImages((c) => c.map((item, i) => (i === index ? { ...item, altEn: e.target.value } : item)))
                  }
                />
                <AdminInput
                  aria-label="Alt RU"
                  value={image.altRu}
                  onChange={(e) =>
                    setImages((c) => c.map((item, i) => (i === index ? { ...item, altRu: e.target.value } : item)))
                  }
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <AdminButton type="button" size="sm" variant="secondary" disabled={index === 0} onClick={() => moveImage(index, -1)}>
                  Move up
                </AdminButton>
                <AdminButton type="button" size="sm" variant="secondary" disabled={index === images.length - 1} onClick={() => moveImage(index, 1)}>
                  Move down
                </AdminButton>
                <AdminButton type="button" size="sm" variant="ghost" onClick={() => setImages((c) => c.filter((_, i) => i !== index))}>
                  Remove
                </AdminButton>
              </div>
            </li>
          ))}
        </ul>
      </AdminFormSection>
      <AdminStickyFormFooter>
        <AdminLoadingButton type="submit" loading={busy}>
          {mode === "edit" ? "Save draft" : "Create draft"}
        </AdminLoadingButton>
        {mode === "edit" ? (
          <>
            <AdminButton type="button" onClick={() => setConfirmPublish(true)} disabled={busy}>
              Publish
            </AdminButton>
            {initial?.status === "PUBLISHED" ? (
              <AdminButton type="button" variant="secondary" onClick={() => setConfirmUnpublish(true)} disabled={busy}>
                Unpublish
              </AdminButton>
            ) : null}
          </>
        ) : null}
      </AdminStickyFormFooter>
      <AdminConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title="Publish room?"
        description="Guests will see this room on the public website when publish requirements are met."
        confirmLabel="Publish"
        loading={busy}
        onConfirm={() => void runPublish(form.getValues())}
      />
      <AdminConfirmDialog
        open={confirmUnpublish}
        onOpenChange={setConfirmUnpublish}
        title="Unpublish room?"
        description="The room will disappear from the public site but remain as a draft."
        confirmLabel="Unpublish"
        loading={busy}
        onConfirm={() => void runUnpublish()}
      />
    </form>
  );
}