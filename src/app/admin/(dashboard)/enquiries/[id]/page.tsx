import { AdminPage } from "@/components/admin/admin-page";
import { EnquiryDetailWorkspace } from "@/components/admin-v2/modules/enquiries/enquiry-detail-workspace";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { canViewEnquiryPii } from "@/lib/enquiries/permissions";
import { toDetailDto } from "@/lib/enquiries/dto";
import { listEnquiryActivities } from "@/server/repositories/enquiry-activities";
import { listEnquiryFollowUpsForEnquiry } from "@/server/repositories/enquiry-follow-ups";
import { listEnquiryNotes } from "@/server/repositories/enquiry-notes";
import { getRoomEnquiryById } from "@/server/repositories/room-enquiries";
import { listAssignableStaff } from "@/server/repositories/users";
import { getSiteSettings } from "@/server/repositories/site-settings";
import { notFound } from "next/navigation";

type Params = Promise<{ id: string }>;

export default async function AdminEnquiryDetailPage({ params }: { params: Params }) {
  try {
    await requireAdminPermission("enquiries:read");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Enquiry">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view this enquiry.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const { id } = await params;
  const doc = await getRoomEnquiryById(id);
  if (!doc) notFound();

  const user = await getAdminSessionUser();
  const includePii = user ? canViewEnquiryPii(user.role) : false;
  const [notes, activities, followUps, staff, settings] = await Promise.all([
    listEnquiryNotes(id),
    listEnquiryActivities(id),
    listEnquiryFollowUpsForEnquiry(id),
    listAssignableStaff(),
    getSiteSettings(),
  ]);

  const enquiry = toDetailDto(doc, includePii);

  return (
    <AdminPage title={enquiry.code} lede="Guest enquiry detail workspace">
      <EnquiryDetailWorkspace
        enquiry={enquiry}
        canPii={includePii}
        staff={staff}
        hotelWhatsapp={settings.whatsappE164}
        hotelTelegram={settings.telegramUrl}
        notes={notes.map((n) => ({
          id: String(n._id),
          authorId: n.authorId,
          content: n.content,
          createdAt: n.createdAt.toISOString(),
        }))}
        activities={activities.map((a) => ({
          id: String(a._id),
          action: a.action,
          previousStatus: a.previousStatus,
          newStatus: a.newStatus,
          metadata: a.metadata,
          createdAt: a.createdAt.toISOString(),
        }))}
        followUps={followUps.map((f) => ({
          id: String(f._id),
          title: f.title,
          description: f.description,
          dueAt: f.dueAt.toISOString(),
          status: f.status,
          version: f.version,
        }))}
      />
    </AdminPage>
  );
}