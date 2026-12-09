"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type Props = {
  phone: string;
  brandName: string;
};

function WhatsAppMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.34 4.94L2 22l5.39-1.41a10 10 0 0 0 4.65 1.18h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2zm5.76 13.92c-.24.68-1.4 1.3-1.94 1.38-.5.08-1.12.11-1.81-.11-.42-.14-.95-.31-1.64-.6-2.88-1.24-4.76-4.14-4.9-4.33-.14-.19-1.16-1.54-1.16-2.94s.73-2.08 1-2.37c.24-.27.64-.39 1.02-.39.12 0 .23 0 .33.01.3.01.45.03.65.5.24.58.82 2 .89 2.15.07.14.12.32.02.51-.09.19-.14.31-.28.48-.14.17-.29.37-.42.5-.14.13-.28.28-.12.55.16.27.72 1.19 1.55 1.93 1.07.95 1.96 1.25 2.24 1.39.28.14.44.12.6-.07.17-.19.7-.81.88-1.09.19-.27.37-.23.62-.14.26.1 1.63.77 1.91.91.28.14.46.21.53.32.07.12.07.68-.17 1.36z"
      />
    </svg>
  );
}

export function WhatsAppChatButton({ phone, brandName }: Props) {
  const t = useTranslations("Enquiry");
  const pathname = usePathname();
  const panelId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const digits = phone.replace(/\D/g, "");
  const aboveCart = pathname.includes("/restaurant");

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!digits) return null;

  function openWhatsApp(text: string) {
    const trimmed = text.trim();
    const url = trimmed ? `https://wa.me/${digits}?text=${encodeURIComponent(trimmed)}` : `https://wa.me/${digits}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div
      className={cn(
        "fixed z-40 flex flex-col gap-3",
        aboveCart
          ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 items-start md:bottom-28 md:left-auto md:right-8 md:items-end"
          : "bottom-5 right-5 items-end md:bottom-8 md:right-8",
      )}
    >
      {open ? (
        <section
          id={panelId}
          role="dialog"
          aria-label={t("whatsapp")}
          className="w-[min(100vw-2.5rem,22.5rem)] overflow-hidden rounded-[1.35rem] bg-white text-[#111b21] shadow-[0_18px_50px_rgb(8_43_45_/_0.28)] ring-1 ring-black/5"
        >
          <header className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#25d366] text-white">
              <WhatsAppMark className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{brandName}</p>
              <p className="text-[0.68rem] text-white/80">{t("whatsapp")}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full px-2 py-1 text-lg leading-none text-white/90 hover:bg-white/10"
              aria-label={t("chatClose")}
            >
              ×
            </button>
          </header>
          <div
            className="bg-[#efeae2] px-3 py-4"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 20%, rgb(255 255 255 / 0.45), transparent 28%), radial-gradient(circle at 80% 0%, rgb(255 255 255 / 0.3), transparent 24%)",
            }}
          >
            <p className="max-w-[16rem] rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-sm leading-5 shadow-sm">
              {t("chatGreeting")}
            </p>
          </div>
          <form
            className="flex items-center gap-2 bg-[#f0f2f5] px-3 py-3"
            onSubmit={(event) => {
              event.preventDefault();
              openWhatsApp(draft);
            }}
          >
            <input
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t("chatPlaceholder")}
              className="h-11 min-w-0 flex-1 rounded-full border-0 bg-white px-4 text-sm text-[#111b21] outline-none ring-1 ring-black/5 placeholder:text-[#667781]"
              aria-label={t("chatPlaceholder")}
            />
            <button
              type="submit"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-white transition-transform hover:scale-[1.03]"
              aria-label={t("chatSend")}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path fill="currentColor" d="M3.4 20.6 21 12 3.4 3.4l.01 6.7L16 12 3.41 13.9z" />
              </svg>
            </button>
          </form>
        </section>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? t("chatClose") : t("openWhatsApp")}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-[0_12px_32px_rgb(37_211_102_/_0.45)] transition-transform hover:scale-[1.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128c7e]"
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <path fill="currentColor" d="M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z" />
          </svg>
        ) : (
          <WhatsAppMark className="h-8 w-8" />
        )}
      </button>
    </div>
  );
}
