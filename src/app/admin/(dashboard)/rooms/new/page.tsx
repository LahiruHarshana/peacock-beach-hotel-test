import { AdminPage } from "@/components/admin/admin-page";
import { RoomEditorV2 } from "@/components/admin-v2/modules/rooms/room-editor-v2";

export default function AdminNewRoomPage() {
  return (
    <AdminPage title="New room" lede="Save a draft first. Publish only after names, descriptions, and at least one verified photograph are ready.">
      <RoomEditorV2 mode="create" />
    </AdminPage>
  );
}
