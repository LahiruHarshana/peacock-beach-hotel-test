"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { translationComplete } from "@/lib/admin/localized";
import { AdminFormSection } from "@/components/admin-v2/forms/admin-form-section";
import { AdminValidationSummary } from "@/components/admin-v2/forms/admin-validation-summary";
import { AdminUnsavedChangesGuard } from "@/components/admin-v2/forms/admin-unsaved-changes-guard";
import { AdminStickyFormFooter } from "@/components/admin-v2/forms/admin-sticky-form-footer";
import { AdminDialog } from "@/components/admin-v2/dialogs/admin-dialog";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminFieldError } from "@/components/admin-v2/forms/admin-field-error";
import { AdminMenuImagePicker } from "@/components/admin-v2/modules/dining/admin-menu-image-picker";

export type MenuItemEditorModel = {
  id?: string;
  version?: number;
  nameEn: string;
  nameRu: string;
  descriptionEn: string;
  descriptionRu: string;
  price: number;
  currency: string;
  category: "food" | "drink";
  published: boolean;
  orderable: boolean;
  sortOrder: number;
  image: string | null;
};

const selectClass =
  "h-10 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text-primary)]";
const textareaClass =
  "w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 py-2 text-sm text-[var(--admin-text-primary)]";

function firstError(errors: Record<string, string[]>, key: string): string | undefined {
  return errors[key]?.[0];
}

function normalizeApiFieldErrors(raw: Record<string, string[]>): Record<string, string[]> {
  const out = { ...raw };
  if (raw["name.en"]) out.nameEn = raw["name.en"];
  if (raw["name.ru"]) out.nameRu = raw["name.ru"];
  if (raw["description.en"]) out.descriptionEn = raw["description.en"];
  if (raw["description.ru"]) out.descriptionRu = raw["description.ru"];
  return out;
}

function validateClient(input: {
  nameEn: string;
  price: number;
  currency: string;
  sortOrder: number;
  image: string;
}): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (!input.nameEn.trim()) errors.nameEn = ["Enter the dish name in English."];
  if (!Number.isFinite(input.price) || input.price < 0 || input.price > 1_000_000) {
    errors.price = ["Enter a price from 0 to 1,000,000."];
  }
  const currency = input.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    errors.currency = ["Enter a 3-letter currency code (for example USD)."];
  }
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0 || input.sortOrder > 999) {
    errors.sortOrder = ["Display order must be a whole number from 0 to 999."];
  }
  const img = input.image.trim();
  if (img && !img.startsWith("/") && !img.startsWith("https://")) {
    errors.image = ["Use a site path starting with / or an HTTPS image URL."];
  }
  return errors;
}

function FormField({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-[var(--admin-text-primary)]">
        {label}
        {required ? <span className="text-[var(--admin-error)]"> *</span> : null}
      </label>
      {hint ? <p className="text-xs text-[var(--admin-text-secondary)]">{hint}</p> : null}
      {children}
      <AdminFieldError message={error} />
    </div>
  );
}

function ToggleRow({
  name,
  checked,
  onChange,
  label,
  hint,
}: {
  name: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-4">
      <input
        name={name}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-[var(--admin-primary)]"
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-[var(--admin-text-primary)]">{label}</span>
        <span className="mt-0.5 block text-xs text-[var(--admin-text-secondary)]">{hint}</span>
      </span>
    </label>
  );
}

export function MenuItemEditorV2({
  open,
  onOpenChange,
  mode,
  initial,
  library = [],
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  mode: "create" | "edit";
  initial?: MenuItemEditorModel;
  library?: Array<{ publicId: string; url?: string; secureUrl?: string }>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [nameEn, setNameEn] = useState(initial?.nameEn ?? "");
  const [nameRu, setNameRu] = useState(initial?.nameRu ?? "");
  const [descriptionEn, setDescriptionEn] = useState(initial?.descriptionEn ?? "");
  const [descriptionRu, setDescriptionRu] = useState(initial?.descriptionRu ?? "");
  const [image, setImage] = useState(initial?.image ?? "");
  const [sortOrder, setSortOrder] = useState(initial?.sortOrder ?? 0);
  const [price, setPrice] = useState(String(initial?.price ?? 0));
  const [currency, setCurrency] = useState(initial?.currency ?? "USD");
  const [category, setCategory] = useState<"food" | "drink">(initial?.category ?? "food");
  const [published, setPublished] = useState(initial?.published ?? false);
  const [orderable, setOrderable] = useState(initial?.orderable ?? true);

  const descComplete = translationComplete({ en: descriptionEn, ru: descriptionRu });
  const saveDisabled = busy || imageUploading;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const priceNum = Number(price);
    const clientErrors = validateClient({
      nameEn,
      price: priceNum,
      currency,
      sortOrder,
      image,
    });
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setBusy(true);
    setErrors({});
    const payload = {
      name: { en: nameEn.trim(), ru: nameRu.trim() || nameEn.trim() },
      description: { en: descriptionEn, ru: descriptionRu || descriptionEn },
      price: priceNum,
      currency: currency.trim().toUpperCase(),
      category,
      published,
      orderable,
      sortOrder,
      image: image.trim() || null,
      optionGroups: [],
    };
    const res =
      mode === "create"
        ? await fetch("/api/admin/dining/menu", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch(`/api/admin/dining/menu/${initial?.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, version: initial?.version }),
          });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      if (res.status === 409) toast.error("Item changed elsewhere. Refresh and retry.");
      setErrors(normalizeApiFieldErrors(json.error?.fieldErrors ?? {}));
      toast.error(json.error?.message ?? "Save failed");
      return;
    }
    toast.success(mode === "create" ? "Menu item added" : "Menu item saved");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      title={mode === "create" ? "Add menu item" : "Edit menu item"}
      className="max-w-3xl w-[min(100vw-2rem,48rem)] -translate-y-[40%] max-h-[90vh] overflow-y-auto"
    >
      <form onSubmit={submit} className="space-y-4">
        <AdminUnsavedChangesGuard dirty={!!nameEn || !!descriptionEn} />
        <AdminValidationSummary errors={errors} />
        <div className="max-h-[min(60vh,32rem)] space-y-4 overflow-y-auto pr-1">
          <AdminFormSection
            title="Basic information"
            description="How this dish appears to guests. English is required; leave Russian blank to copy from English when you save."
          >
            <FormField
              label="Dish name (English)"
              htmlFor="menuNameEn"
              required
              error={firstError(errors, "nameEn")}
            >
              <AdminInput
                id="menuNameEn"
                name="menuNameEn"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Grilled sea bass"
                aria-invalid={Boolean(firstError(errors, "nameEn"))}
              />
            </FormField>
            <FormField
              label="Dish name (Russian)"
              htmlFor="menuNameRu"
              hint="Optional. Shown on the Russian version of the menu."
              error={firstError(errors, "nameRu")}
            >
              <AdminInput
                id="menuNameRu"
                name="menuNameRu"
                value={nameRu}
                onChange={(e) => setNameRu(e.target.value)}
                placeholder="Оставьте пустым, чтобы использовать английское название"
              />
            </FormField>
          </AdminFormSection>

          <AdminFormSection title="Category" description="Group this item under food or drinks on the menu.">
            <FormField label="Menu category" htmlFor="menuCategory">
              <select
                id="menuCategory"
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value as "food" | "drink")}
                className={selectClass}
              >
                <option value="food">Food</option>
                <option value="drink">Drink</option>
              </select>
            </FormField>
          </AdminFormSection>

          <AdminFormSection
            title="Pricing"
            description="Amount guests see before ordering. Display order controls sort position and the default photo when no custom image is set."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Price" htmlFor="menuPrice" required error={firstError(errors, "price")}>
                <AdminInput
                  id="menuPrice"
                  name="price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                  aria-invalid={Boolean(firstError(errors, "price"))}
                />
              </FormField>
              <FormField
                label="Currency"
                htmlFor="menuCurrency"
                required
                hint="Three-letter code, for example USD."
                error={firstError(errors, "currency")}
              >
                <AdminInput
                  id="menuCurrency"
                  name="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  maxLength={3}
                  placeholder="USD"
                  aria-invalid={Boolean(firstError(errors, "currency"))}
                />
              </FormField>
            </div>
            <FormField
              label="Display order"
              htmlFor="menuSortOrder"
              hint="Lower numbers appear first. Also selects the placeholder photo if you skip a custom image."
              error={firstError(errors, "sortOrder")}
            >
              <AdminInput
                id="menuSortOrder"
                name="sortOrder"
                type="number"
                min={0}
                max={999}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
              />
            </FormField>
          </AdminFormSection>

          <AdminFormSection
            title="Description"
            description="A short summary for the menu card and order screen."
          >
            <div className="mb-2 flex justify-end">
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                  descComplete
                    ? "bg-emerald-500/15 text-[var(--admin-success)]"
                    : "bg-amber-500/15 text-[var(--admin-warning)]"
                }`}
              >
                {descComplete ? "EN + RU descriptions" : "Russian will match English if left empty"}
              </span>
            </div>
            <FormField
              label="Description (English)"
              htmlFor="menuDescEn"
              error={firstError(errors, "descriptionEn")}
            >
              <textarea
                id="menuDescEn"
                name="menuDescEn"
                rows={4}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className={textareaClass}
                placeholder="Fresh catch, herbs, and citrus."
              />
            </FormField>
            <FormField label="Description (Russian)" htmlFor="menuDescRu" error={firstError(errors, "descriptionRu")}>
              <textarea
                id="menuDescRu"
                name="menuDescRu"
                rows={4}
                value={descriptionRu}
                onChange={(e) => setDescriptionRu(e.target.value)}
                className={textareaClass}
              />
            </FormField>
          </AdminFormSection>

          <AdminFormSection title="Photo" description="Upload a photo or link an existing image from the site or media library.">
            <AdminMenuImagePicker
              sortOrder={sortOrder}
              value={image}
              onChange={setImage}
              library={library}
              onUploadingChange={setImageUploading}
              error={firstError(errors, "image")}
            />
          </AdminFormSection>

          <AdminFormSection
            title="Availability and status"
            description="Control whether guests can see and order this item on the website."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <ToggleRow
                name="published"
                checked={published}
                onChange={setPublished}
                label="Show on the public menu"
                hint="When off, the dish stays hidden until you publish it."
              />
              <ToggleRow
                name="orderable"
                checked={orderable}
                onChange={setOrderable}
                label="Guests can order this"
                hint="Turn off temporarily when an item is sold out."
              />
            </div>
          </AdminFormSection>
        </div>
        <AdminStickyFormFooter>
          <AdminButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </AdminButton>
          <AdminLoadingButton type="submit" loading={busy} disabled={saveDisabled}>
            {mode === "create" ? "Add menu item" : "Save changes"}
          </AdminLoadingButton>
        </AdminStickyFormFooter>
      </form>
    </AdminDialog>
  );
}