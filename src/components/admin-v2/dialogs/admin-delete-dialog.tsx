"use client";

import { AdminConfirmDialog } from "@/components/admin-v2/dialogs/admin-confirm-dialog";

export function AdminDeleteDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  return (
    <AdminConfirmDialog
      {...props}
      title={props.title ?? "Delete permanently?"}
      description={props.description ?? "This action cannot be undone."}
      confirmLabel="Delete"
      destructive
    />
  );
}