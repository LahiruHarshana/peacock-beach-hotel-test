"use client";

import { signOut } from "next-auth/react";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

export function AdminSignOutButton({ tone = "sidebar" }: { tone?: "sidebar" | "surface" }) {
  const className =
    tone === "sidebar"
      ? "w-full border-white/20 bg-white/10 text-white hover:bg-white/20"
      : "w-full";
  return (
    <AdminButton
      type="button"
      variant={tone === "sidebar" ? "secondary" : "ghost"}
      className={className}
      onClick={() => signOut({ callbackUrl: "/admin/login" })}
    >
      Sign out
    </AdminButton>
  );
}