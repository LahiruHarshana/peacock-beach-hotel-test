import { notFound } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { EventEditorV2 } from "@/components/admin-v2/modules/events/event-editor-v2";
import { listMediaAssets } from "@/server/repositories/media";
import { getEventById } from "@/server/repositories/events";

type PageProps = { params: Promise<{ id: string }> };

function dateInput(value: Date) {
  return new Date(value).toISOString().slice(0, 16);
}

export default async function AdminEditEventPage({ params }: PageProps) {
  const { id } = await params;
  const [event, assets] = await Promise.all([getEventById(id).catch(() => null), listMediaAssets(30).catch(() => [])]);
  if (!event) notFound();
  const library = assets.map((a) => ({ publicId: String(a.publicId), url: String(a.secureUrl ?? "") }));

  return (
    <AdminPage title="Edit event" lede={event.slug}>
      <EventEditorV2
        library={library}
        mode="edit"
        initial={{
          id,
          version: event.version,
          slug: event.slug,
          titleEn: event.title.en,
          titleRu: event.title.ru,
          descriptionEn: event.description.en,
          descriptionRu: event.description.ru,
          startAt: dateInput(event.startAt),
          endAt: dateInput(event.endAt),
          heroPublicId: event.heroMedia?.publicId ?? null,
        }}
      />
    </AdminPage>
  );
}
