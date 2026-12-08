"use client";

import { useRouter } from "next/navigation";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

export function MediaHealthRefresh() {
  const router = useRouter();
  return (
    <AdminButton type="button" className="mt-4" onClick={() => void router.refresh()}>
      Refresh health preflight
    </AdminButton>
  );
}