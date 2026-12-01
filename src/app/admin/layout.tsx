import "@/app/globals.css";
import "@/app/admin/admin.css";
import { Inter } from "next/font/google";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";
import { AdminThemeProvider } from "@/components/admin-v2/providers/admin-theme-provider";
import type { ChildrenProps } from "@/types/page-props";

const inter = Inter({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-admin",
  display: "swap",
});

export const metadata = {
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: ChildrenProps) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body
        data-admin
        data-theme="light"
        className="min-h-full font-[family-name:var(--font-admin)] antialiased"
        style={{ fontFamily: "var(--font-admin), system-ui, sans-serif" }}
      >
        <SessionProvider>
          <AdminThemeProvider>
            {children}
            <Toaster richColors position="top-center" />
          </AdminThemeProvider>
        </SessionProvider>
      </body>
    </html>
  );
}