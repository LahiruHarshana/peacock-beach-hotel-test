"use client";

import { AdminDialog } from "@/components/admin-v2/dialogs/admin-dialog";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

export function AdminConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive,
  loading,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  return (
    <AdminDialog open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <div className="flex justify-end gap-2">
        <AdminButton type="button" variant="ghost" size="sm" disabled={loading} onClick={() => onOpenChange(false)}>
          {cancelLabel}
        </AdminButton>
        <AdminLoadingButton
          type="button"
          size="sm"
          loading={loading}
          variant={destructive ? "danger" : "primary"}
          onClick={() => void onConfirm()}
        >
          {confirmLabel}
        </AdminLoadingButton>
      </div>
    </AdminDialog>
  );
}