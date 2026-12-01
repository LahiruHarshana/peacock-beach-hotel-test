"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { MediaUploader } from "@/components/admin/media-uploader";
import { AdminImagePicker } from "@/components/admin-v2/media/admin-image-picker";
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

const eventFormSchema = z
  .object({
    slug: slugSchema,
    titleEn: z.string().trim().min(1),
    titleRu: z.string().trim(),
    descriptionEn: z.string().trim().min(1),
    descriptionRu: z.string().trim(),
    startAt: z.string().min(1),
    endAt: z.string().min(1),
    heroPublicId: z.string().nullable(),
  })
  .refine((d) => new Date(d.endAt) >= new Date(d.startAt), { message: "End must be after start.", path: ["endAt"] });

type EventFormValues = z.infer<typeof eventFormSchema>;

type Props = {
  mode: "create" | "edit";
  library?: Array<{ publicId: string; url: string }>;
  initial?: {
    id?: string;
    version?: number;
    slug?: string;
    titleEn?: string;
    titleRu?: string;
    descriptionEn?: string;
    descriptionRu?: string;
    startAt?: string;
    endAt?: string;
    heroPublicId?: string | null;
    status?: "DRAFT" | "PUBLISHED";
  };
};

export function EventEditorV2({ mode, initial, library = [] }: Props) {
  const router = useRouter();
  const [version, setVersion] = useState(initial?.version ?? 1);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [heroPublicId, setHeroPublicId] = useState<string | null>(initial?.heroPublicId ?? null);

  const form = useForm<EventFormValues>({
    defaultValues: {
      slug: initial?.slug ?? "",
      titleEn: initial?.titleEn ?? "",
      titleRu: initial?.titleRu ?? "",
      descriptionEn: initial?.descriptionEn ?? "",
      descriptionRu: initial?.descriptionRu ?? "",
      startAt: initial?.startAt ?? "",
      endAt: initial?.endAt ?? "",
      heroPublicId: initial?.heroPublicId ?? null,
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library -- bilingual fields need live values
  const values = form.watch();
  const dirty = form.formState.isDirty || heroPublicId !== (initial?.heroPublicId ?? null);

  function apiBody(values: EventFormValues) {
    return {
      slug: values.slug,
      title: { en: values.titleEn, ru: values.titleRu || values.titleEn },
      description: { en: values.descriptionEn, ru: values.descriptionRu || values.descriptionEn },
      startAt: values.startAt,
      endAt: values.endAt,
      heroMedia: heroPublicId ? { publicId: heroPublicId, resourceType: "image" as const } : null,
      status: "DRAFT" as const,
    };
  }

  async function saveDraft(raw: EventFormValues) {
    setBusy(true);
    setFieldErrors({});
    const parsed = eventFormSchema.safeParse(raw);
    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors as Record<string, string[]>);
      setBusy(false);
      return;
    }
    const values = parsed.data;
    try {
      const body = apiBody(values);
      const res =
        mode === "create"
          ? await fetch("/api/admin/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
          : await fetch(`/api/admin/events/${initial?.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...body, version }),
            });
      const json = await res.json();
      if (!json.ok) {
        if (res.status === 409) {
          toast.error("This event was updated elsewhere. Refresh and try again.");
          router.refresh();
          return;
        }
        setFieldErrors(json.error?.fieldErrors ?? {});
        throw new Error(json.error?.message ?? "Save failed");
      }
      toast.success(mode === "create" ? "Event draft created" : "Draft saved");
      form.reset(values);
      if (mode === "create") router.push(`/admin/events/${json.data.id}`);
      else {
        setVersion((v) => v + 1);
        router.refresh();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save event");
    } finally {
      setBusy(false);
    }
  }

  async function publish(values: EventFormValues) {
    setConfirmPublish(false);
    setBusy(true);
    setFieldErrors({});
    try {
      const body = apiBody(values);
      const saved = await fetch(`/api/admin/events/${initial?.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, version }),
      });
      const savedJson = await saved.json();
      if (!savedJson.ok) {
        setFieldErrors(savedJson.error?.fieldErrors ?? {});
        throw new Error(savedJson.error?.message ?? "Save failed");
      }
      const pub = await fetch(`/api/admin/events/${initial?.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: version + 1 }),
      });
      const pubJson = await pub.json();
      if (!pubJson.ok) throw new Error(pubJson.error?.message ?? "Publish failed");
      toast.success("Event published");
      setVersion((v) => v + 2);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to publish");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="max-w-3xl space-y-6 pb-24" onSubmit={form.handleSubmit(saveDraft)}>
      <AdminUnsavedChangesGuard dirty={dirty} />
      <AdminValidationSummary errors={fieldErrors} />
      <AdminFormSection title="General information">
        <label className="text-sm text-[var(--admin-text-secondary)]">
          Slug
          <AdminInput className="mt-1" {...form.register("slug")} disabled={mode === "edit"} />
        </label>
      </AdminFormSection>
      <AdminFormSection title="Bilingual content">
        <AdminBilingualField
          labelEn="Title (English)"
          labelRu="Title (Russian)"
          nameEn="titleEn"
          nameRu="titleRu"
          enValue={values.titleEn}
          ruValue={values.titleRu}
          onEnChange={(v) => form.setValue("titleEn", v, { shouldDirty: true })}
          onRuChange={(v) => form.setValue("titleRu", v, { shouldDirty: true })}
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
      <AdminFormSection title="Schedule" description="Displayed in Asia/Colombo for staff operations.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-[var(--admin-text-secondary)]">
            Starts
            <AdminInput type="datetime-local" className="mt-1" {...form.register("startAt")} />
          </label>
          <label className="text-sm text-[var(--admin-text-secondary)]">
            Ends
            <AdminInput type="datetime-local" className="mt-1" {...form.register("endAt")} />
          </label>
        </div>
      </AdminFormSection>
      <AdminFormSection title="Hero media">
        <MediaUploader category="events" onUploaded={(asset) => setHeroPublicId(asset.publicId)} />
        <AdminImagePicker label="Hero image" value={heroPublicId} onChange={setHeroPublicId} library={library} name="hero" />
      </AdminFormSection>
      <AdminStickyFormFooter>
        <AdminLoadingButton type="submit" loading={busy}>
          Save draft
        </AdminLoadingButton>
        {mode === "edit" ? (
          <AdminButton type="button" onClick={() => setConfirmPublish(true)} disabled={busy}>
            Publish
          </AdminButton>
        ) : null}
      </AdminStickyFormFooter>
      <AdminConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title="Publish event?"
        description="Published events appear on the public events page within their schedule."
        confirmLabel="Publish"
        loading={busy}
        onConfirm={() => void publish(form.getValues())}
      />
    </form>
  );
}