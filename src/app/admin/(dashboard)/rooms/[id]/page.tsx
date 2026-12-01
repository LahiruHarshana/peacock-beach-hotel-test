import { notFound } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { RoomEditorV2 } from "@/components/admin-v2/modules/rooms/room-editor-v2";
import { cloudinaryImageUrl } from "@/lib/media/cloudinary";
import { getRoomById } from "@/server/repositories/rooms";

function roomImagePreview(publicId: string) {
  try {
    return cloudinaryImageUrl(publicId, 800);
  } catch {
    return undefined;
  }
}

type PageProps = { params: Promise<{ id: string }> };

export default async function AdminEditRoomPage({ params }: PageProps) {
  const { id } = await params;
  const room = await getRoomById(id).catch(() => null);
  if (!room) notFound();

  return (
    <AdminPage title="Edit room" lede={room.slug}>
      <RoomEditorV2
        mode="edit"
        initial={{
          id,
          version: room.version,
          slug: room.slug,
          nameEn: room.name.en,
          nameRu: room.name.ru,
          descriptionEn: room.description.en,
          descriptionRu: room.description.ru,
          capacity: room.capacity,
          amenities: room.amenities,
          priceDisplay: room.priceDisplay,
          currency: room.currency,
          status: room.status,
          images: room.images.map((image) => ({
            publicId: image.publicId,
            altEn: image.alt.en,
            altRu: image.alt.ru,
            previewUrl: roomImagePreview(image.publicId),
          })),
        }}
      />
    </AdminPage>
  );
}
