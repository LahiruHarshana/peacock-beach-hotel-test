"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AdminFormSection } from "@/components/admin-v2/forms/admin-form-section";
import { AdminBilingualField } from "@/components/admin-v2/forms/admin-bilingual-field";
import { AdminValidationSummary } from "@/components/admin-v2/forms/admin-validation-summary";
import { AdminUnsavedChangesGuard } from "@/components/admin-v2/forms/admin-unsaved-changes-guard";
import { AdminStickyFormFooter } from "@/components/admin-v2/forms/admin-sticky-form-footer";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminImagePicker } from "@/components/admin-v2/media/admin-image-picker";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";

export type SettingsInitial = {
  version: number;
  brandNameEn: string;
  brandNameRu: string;
  metaDescriptionEn: string;
  metaDescriptionRu: string;
  whatsappE164: string | null;
  telegramUrl: string | null;
  addressEn: string;
  addressRu: string;
  mapUrl: string | null;
  aboutBodyEn: string;
  aboutBodyRu: string;
  restaurantIntroEn: string;
  restaurantIntroRu: string;
  heroImagePublicId: string | null;
  homeHeroTheme: "dark" | "light";
  storyImagePublicId: string | null;
  socialImagePublicId: string | null;
  restaurantImagePublicId: string | null;
  galleryRoomsImagePublicId: string | null;
  galleryRestaurantImagePublicId: string | null;
  galleryEventsImagePublicId: string | null;
  galleryAboutImagePublicId: string | null;
  reviewsImagePublicId: string | null;
  closerImagePublicId: string | null;
};

type LibraryImage = { publicId: string; url: string };

const SECTIONS = [
  { id: "hotel", label: "Hotel & SEO" },
  { id: "contact", label: "Contact" },
  { id: "content", label: "Page content" },
  { id: "media", label: "Website images" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

export function SettingsSectionsV2({ initial, library }: { initial: SettingsInitial; library: LibraryImage[] }) {
  const router = useRouter();
  const [section, setSection] = useState<SectionId>("hotel");
  const [version, setVersion] = useState(initial.version);
  const [baseline, setBaseline] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  const dirty = JSON.stringify(sectionFields(section, draft)) !== JSON.stringify(sectionFields(section, baseline));

  const patchSection = useCallback(async () => {
    setBusy(true);
    setErrors({});
    const body = { ...sectionFields(section, draft), version };
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      if (res.status === 409) {
        toast.error("Settings changed elsewhere. Reloading latest values…");
        router.refresh();
        return;
      }
      setErrors(json.error?.fieldErrors ?? {});
      toast.error(json.error?.message ?? "Could not save this section");
      return;
    }
    const nextVersion = Number(json.data?.version ?? version + 1);
    const next = { ...baseline, ...patchToFlat(body), version: nextVersion };
    setVersion(nextVersion);
    setBaseline(next);
    setDraft(next);
    toast.success("Section saved — public pages may reflect these values.");
    router.refresh();
  }, [section, draft, baseline, router, version]);

  function discard() {
    setDraft(baseline);
    setErrors({});
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <nav className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label="Settings sections">
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSection(item.id);
              setErrors({});
            }}
            className={`rounded-lg px-3 py-2 text-left text-sm font-medium ${
              section === item.id
                ? "bg-[var(--admin-primary)] text-white"
                : "bg-[var(--admin-surface)] text-[var(--admin-text-secondary)] ring-1 ring-[var(--admin-border)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <div className="rounded-xl bg-[var(--admin-surface)] p-6 ring-1 ring-[var(--admin-border)]">
        <p className="mb-4 text-sm text-[var(--admin-text-secondary)]">
          Saving updates only the fields in this section. Other settings are left unchanged on the server.
        </p>
        <AdminUnsavedChangesGuard dirty={dirty} />
        <AdminValidationSummary errors={errors} />
        {section === "hotel" ? (
          <AdminFormSection title="Hotel information">
            <AdminBilingualField
              labelEn="Hotel name"
              labelRu="Hotel name (RU)"
              nameEn="brandNameEn"
              nameRu="brandNameRu"
              enValue={draft.brandNameEn}
              ruValue={draft.brandNameRu}
              onEnChange={(v) => setDraft((d) => ({ ...d, brandNameEn: v }))}
              onRuChange={(v) => setDraft((d) => ({ ...d, brandNameRu: v }))}
            />
            <AdminBilingualField
              labelEn="Homepage meta description"
              labelRu="Homepage meta description (RU)"
              nameEn="metaDescriptionEn"
              nameRu="metaDescriptionRu"
              multiline
              enValue={draft.metaDescriptionEn}
              ruValue={draft.metaDescriptionRu}
              onEnChange={(v) => setDraft((d) => ({ ...d, metaDescriptionEn: v }))}
              onRuChange={(v) => setDraft((d) => ({ ...d, metaDescriptionRu: v }))}
            />
          </AdminFormSection>
        ) : null}
        {section === "contact" ? (
          <AdminFormSection title="Contact">
            <label className="block space-y-1 text-sm">
              <span className="font-medium">WhatsApp (E.164)</span>
              <AdminInput
                value={draft.whatsappE164 ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, whatsappE164: e.target.value || null }))}
                placeholder="+94…"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Telegram URL</span>
              <AdminInput
                value={draft.telegramUrl ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, telegramUrl: e.target.value || null }))}
                placeholder="https://t.me/…"
              />
            </label>
            <AdminBilingualField
              labelEn="Address"
              labelRu="Address (RU)"
              nameEn="addressEn"
              nameRu="addressRu"
              multiline
              enValue={draft.addressEn}
              ruValue={draft.addressRu}
              onEnChange={(v) => setDraft((d) => ({ ...d, addressEn: v }))}
              onRuChange={(v) => setDraft((d) => ({ ...d, addressRu: v }))}
            />
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Map link</span>
              <AdminInput
                value={draft.mapUrl ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, mapUrl: e.target.value || null }))}
              />
            </label>
          </AdminFormSection>
        ) : null}
        {section === "content" ? (
          <AdminFormSection title="Page content">
            <AdminBilingualField
              labelEn="About body"
              labelRu="About body (RU)"
              nameEn="aboutBodyEn"
              nameRu="aboutBodyRu"
              multiline
              enValue={draft.aboutBodyEn}
              ruValue={draft.aboutBodyRu}
              onEnChange={(v) => setDraft((d) => ({ ...d, aboutBodyEn: v }))}
              onRuChange={(v) => setDraft((d) => ({ ...d, aboutBodyRu: v }))}
            />
            <AdminBilingualField
              labelEn="Restaurant introduction"
              labelRu="Restaurant introduction (RU)"
              nameEn="restaurantIntroEn"
              nameRu="restaurantIntroRu"
              multiline
              enValue={draft.restaurantIntroEn}
              ruValue={draft.restaurantIntroRu}
              onEnChange={(v) => setDraft((d) => ({ ...d, restaurantIntroEn: v }))}
              onRuChange={(v) => setDraft((d) => ({ ...d, restaurantIntroRu: v }))}
            />
          </AdminFormSection>
        ) : null}
        {section === "media" ? (
          <div className="space-y-6">
            <AdminFormSection title="Homepage hero">
              <AdminImagePicker
                label="Hero image"
                library={library}
                value={draft.heroImagePublicId}
                onChange={(v) => setDraft((d) => ({ ...d, heroImagePublicId: v }))}
                name="hero"
              />
              <label className="flex flex-col gap-1 text-sm">
                Hero theme
                <select
                  className="h-10 rounded-lg border border-[var(--admin-border)] px-3"
                  value={draft.homeHeroTheme}
                  onChange={(e) => setDraft((d) => ({ ...d, homeHeroTheme: e.target.value === "dark" ? "dark" : "light" }))}
                >
                  <option value="dark">Dark overlay</option>
                  <option value="light">Light overlay</option>
                </select>
              </label>
            </AdminFormSection>
            {([
              ["storyImagePublicId", "Homepage story panel"],
              ["restaurantImagePublicId", "Restaurant highlight"],
              ["socialImagePublicId", "Social sharing image"],
              ["galleryRoomsImagePublicId", "Gallery — rooms"],
              ["galleryRestaurantImagePublicId", "Gallery — restaurant"],
              ["galleryEventsImagePublicId", "Gallery — events"],
              ["galleryAboutImagePublicId", "Gallery — about"],
              ["reviewsImagePublicId", "Reviews panel"],
              ["closerImagePublicId", "Closing panel"],
            ] as const).map(([key, label]) => (
              <AdminImagePicker
                key={key}
                label={label}
                library={library}
                value={draft[key]}
                onChange={(v) => setDraft((d) => ({ ...d, [key]: v }))}
                name={key}
              />
            ))}
          </div>
        ) : null}
        <AdminStickyFormFooter>
          <AdminButton type="button" variant="ghost" disabled={!dirty || busy} onClick={discard}>
            Discard
          </AdminButton>
          <AdminLoadingButton type="button" loading={busy} disabled={!dirty} onClick={() => patchSection()}>
            Save section
          </AdminLoadingButton>
        </AdminStickyFormFooter>
      </div>
    </div>
  );
}

function emptyToNull(value: string) {
  const text = value.trim();
  return text.length ? text : null;
}

function sectionFields(section: SectionId, d: SettingsInitial) {
  switch (section) {
    case "hotel":
      return {
        brandName: { en: d.brandNameEn, ru: d.brandNameRu },
        metaDescription: { en: d.metaDescriptionEn, ru: d.metaDescriptionRu },
      };
    case "contact":
      return {
        whatsappE164: emptyToNull(d.whatsappE164 ?? ""),
        telegramUrl: emptyToNull(d.telegramUrl ?? ""),
        address: { en: d.addressEn, ru: d.addressRu },
        mapUrl: emptyToNull(d.mapUrl ?? ""),
      };
    case "content":
      return {
        aboutBody: { en: d.aboutBodyEn, ru: d.aboutBodyRu },
        restaurantIntro: { en: d.restaurantIntroEn, ru: d.restaurantIntroRu },
      };
    case "media":
      return {
        heroImagePublicId: d.heroImagePublicId,
        homeHeroTheme: d.homeHeroTheme,
        storyImagePublicId: d.storyImagePublicId,
        socialImagePublicId: d.socialImagePublicId,
        restaurantImagePublicId: d.restaurantImagePublicId,
        galleryRoomsImagePublicId: d.galleryRoomsImagePublicId,
        galleryRestaurantImagePublicId: d.galleryRestaurantImagePublicId,
        galleryEventsImagePublicId: d.galleryEventsImagePublicId,
        galleryAboutImagePublicId: d.galleryAboutImagePublicId,
        reviewsImagePublicId: d.reviewsImagePublicId,
        closerImagePublicId: d.closerImagePublicId,
      };
  }
}

function patchToFlat(body: ReturnType<typeof sectionFields>) {
  const flat: Partial<SettingsInitial> = {};
  if ("brandName" in body && body.brandName) {
    flat.brandNameEn = body.brandName.en;
    flat.brandNameRu = body.brandName.ru;
  }
  if ("metaDescription" in body && body.metaDescription) {
    flat.metaDescriptionEn = body.metaDescription.en;
    flat.metaDescriptionRu = body.metaDescription.ru;
  }
  if ("whatsappE164" in body) flat.whatsappE164 = body.whatsappE164 ?? null;
  if ("telegramUrl" in body) flat.telegramUrl = body.telegramUrl ?? null;
  if ("address" in body && body.address) {
    flat.addressEn = body.address.en;
    flat.addressRu = body.address.ru;
  }
  if ("mapUrl" in body) flat.mapUrl = body.mapUrl ?? null;
  if ("aboutBody" in body && body.aboutBody) {
    flat.aboutBodyEn = body.aboutBody.en;
    flat.aboutBodyRu = body.aboutBody.ru;
  }
  if ("restaurantIntro" in body && body.restaurantIntro) {
    flat.restaurantIntroEn = body.restaurantIntro.en;
    flat.restaurantIntroRu = body.restaurantIntro.ru;
  }
  const imageKeys = [
    "heroImagePublicId",
    "homeHeroTheme",
    "storyImagePublicId",
    "socialImagePublicId",
    "restaurantImagePublicId",
    "galleryRoomsImagePublicId",
    "galleryRestaurantImagePublicId",
    "galleryEventsImagePublicId",
    "galleryAboutImagePublicId",
    "reviewsImagePublicId",
    "closerImagePublicId",
  ] as const;
  for (const key of imageKeys) {
    if (key in body) (flat as Record<string, unknown>)[key] = (body as Record<string, unknown>)[key];
  }
  return flat;
}