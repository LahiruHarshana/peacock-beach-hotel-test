"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AdminFormSection } from "@/components/admin-v2/forms/admin-form-section";
import { AdminBilingualField } from "@/components/admin-v2/forms/admin-bilingual-field";
import { AdminValidationSummary } from "@/components/admin-v2/forms/admin-validation-summary";
import { AdminUnsavedChangesGuard } from "@/components/admin-v2/forms/admin-unsaved-changes-guard";
import { AdminStickyFormFooter } from "@/components/admin-v2/forms/admin-sticky-form-footer";
import { AdminDialog } from "@/components/admin-v2/dialogs/admin-dialog";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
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
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [nameEn, setNameEn] = useState(initial?.nameEn ?? "");
  const [nameRu, setNameRu] = useState(initial?.nameRu ?? "");
  const [descriptionEn, setDescriptionEn] = useState(initial?.descriptionEn ?? "");
  const [descriptionRu, setDescriptionRu] = useState(initial?.descriptionRu ?? "");
  const [image, setImage] = useState(initial?.image ?? "");
  const [sortOrder, setSortOrder] = useState(initial?.sortOrder ?? 0);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    const data = new FormData(event.currentTarget);
    const payload = {
      name: { en: nameEn, ru: nameRu || nameEn },
      description: { en: descriptionEn, ru: descriptionRu || descriptionEn },
      price: Number(data.get("price")),
      currency: String(data.get("currency") || "USD"),
      category: data.get("category"),
      published: data.get("published") === "on",
      orderable: data.get("orderable") === "on",
      sortOrder: Number(data.get("sortOrder") ?? 0),
      image: image.trim() || null,
      optionGroups: [],
    };
    const res =
      mode === "create"
        ? await fetch("/api/admin/dining/menu", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        : await fetch(`/api/admin/dining/menu/${initial?.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, version: initial?.version }),
          });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      if (res.status === 409) toast.error("Item changed elsewhere. Refresh and retry.");
      setErrors(json.error?.fieldErrors ?? {});
      toast.error(json.error?.message ?? "Save failed");
      return;
    }
    toast.success(mode === "create" ? "Dish created" : "Dish saved");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <AdminDialog open={open} onOpenChange={onOpenChange} title={mode === "create" ? "New menu item" : "Edit menu item"} className="max-w-2xl w-[min(100vw-2rem,42rem)] -translate-y-[40%] max-h-[90vh] overflow-y-auto">
      <form onSubmit={submit}>
        <AdminUnsavedChangesGuard dirty={!!nameEn || !!descriptionEn} />
        <AdminValidationSummary errors={errors} />
        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          <AdminFormSection title="Bilingual content">
            <AdminBilingualField
              labelEn="Name"
              labelRu="Name (RU)"
              nameEn="menuNameEn"
              nameRu="menuNameRu"
              enValue={nameEn}
              ruValue={nameRu}
              onEnChange={setNameEn}
              onRuChange={setNameRu}
            />
            <AdminBilingualField
              labelEn="Description"
              labelRu="Description (RU)"
              nameEn="menuDescEn"
              nameRu="menuDescRu"
              enValue={descriptionEn}
              ruValue={descriptionRu}
              multiline
              onEnChange={setDescriptionEn}
              onRuChange={setDescriptionRu}
            />
          </AdminFormSection>
          <AdminFormSection title="Pricing & category">
            <div className="grid gap-3 sm:grid-cols-3">
              <AdminInput name="price" type="number" min={0} step="0.01" defaultValue={initial?.price ?? 0} required />
              <AdminInput name="currency" defaultValue={initial?.currency ?? "USD"} maxLength={3} />
              <select name="category" defaultValue={initial?.category ?? "food"} className="h-10 rounded-lg border border-[var(--admin-border)] px-3 text-sm">
                <option value="food">Food</option>
                <option value="drink">Drink</option>
              </select>
            </div>
            <AdminInput
              name="sortOrder"
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
            />
            <label className="flex items-center gap-2 text-sm">
              <input name="published" type="checkbox" defaultChecked={initial?.published ?? false} /> Published on public menu
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input name="orderable" type="checkbox" defaultChecked={initial?.orderable ?? true} /> Available to order (uncheck for temporary sold out)
            </label>
          </AdminFormSection>
          <AdminFormSection title="Image">
            <AdminMenuImagePicker sortOrder={sortOrder} value={image} onChange={setImage} library={library} />
          </AdminFormSection>
        </div>
        <AdminStickyFormFooter>
          <AdminButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </AdminButton>
          <AdminLoadingButton type="submit" loading={busy}>
            Save
          </AdminLoadingButton>
        </AdminStickyFormFooter>
      </form>
    </AdminDialog>
  );
}