import { MediaWorkspaceNav } from "@/components/admin-v2/modules/media/media-workspace-nav";

export default function MediaWorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <MediaWorkspaceNav />
      {children}
    </div>
  );
}