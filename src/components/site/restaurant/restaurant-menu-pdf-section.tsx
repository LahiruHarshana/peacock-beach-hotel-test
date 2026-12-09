"use client";

import dynamic from "next/dynamic";

const MenuPdfViewerSection = dynamic(
  () =>
    import("@/components/dining/menu-pdf-viewer-section").then((mod) => mod.MenuPdfViewerSection),
  {
    ssr: false,
    loading: () => (
      <section className="border-t border-line bg-surface/20 px-[5vw] py-16 md:px-[7vw] md:py-24">
        <div className="mx-auto max-w-[82rem]">
          <div className="mt-10 flex min-h-[min(70vh,32rem)] items-center justify-center rounded-[1.75rem] bg-canvas/40 ring-1 ring-line/30">
            <div
              className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-signal"
              aria-hidden
            />
          </div>
        </div>
      </section>
    ),
  },
);

export function RestaurantMenuPdfSection({ scene }: { scene: string }) {
  return <MenuPdfViewerSection scene={scene} />;
}