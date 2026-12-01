"use client";

import { Loader2 } from "lucide-react";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import type { ComponentProps } from "react";

export function AdminLoadingButton({
  loading,
  children,
  ...props
}: ComponentProps<typeof AdminButton> & { loading?: boolean }) {
  return (
    <AdminButton {...props} disabled={loading || props.disabled} aria-busy={loading}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {children}
    </AdminButton>
  );
}