import { AdminPage } from "@/components/admin/admin-page";
import { buildWebsiteMediaSlotMappings } from "@/lib/media/existing-website-media-registry";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";

export default async function WebsiteAssetsPage() {
  const registry = buildWebsiteMediaSlotMappings();
  const db = await getDb();
  const assets = await db
    .collection(COLLECTIONS.mediaAssets)
    .find({ $or: [{ isProtected: true }, { isExistingWebsiteAsset: true }] })
    .project({ publicId: 1, originalSourcePath: 1, checksum: 1, isProtected: 1 })
    .limit(200)
    .toArray();
  const byPath = new Map(assets.map((row) => [String(row.originalSourcePath), row]));

  return (
    <AdminPage
      title="Website originals"
      lede={`${registry.length} code-managed content slots. Public pages still render from protected local paths and content modules until owner-approved cutover.`}
    >
      <div className="overflow-x-auto rounded-xl ring-1 ring-[var(--admin-border)]">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[var(--admin-surface-muted)] text-xs uppercase text-[var(--admin-text-secondary)]">
            <tr>
              <th className="px-4 py-3">Slot</th>
              <th className="px-4 py-3">Public path</th>
              <th className="px-4 py-3">Proposed public ID</th>
              <th className="px-4 py-3">Mongo registration</th>
            </tr>
          </thead>
          <tbody>
            {registry.map((slot) => {
              const doc = byPath.get(slot.publicPath);
              return (
                <tr key={slot.slotKey} className="border-t border-[var(--admin-border)]">
                  <td className="px-4 py-3 font-mono text-xs">{slot.slotKey}</td>
                  <td className="px-4 py-3">{slot.publicPath}</td>
                  <td className="px-4 py-3 font-mono text-xs">{slot.proposedPublicId}</td>
                  <td className="px-4 py-3">{doc?.publicId ?? "Not registered"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}