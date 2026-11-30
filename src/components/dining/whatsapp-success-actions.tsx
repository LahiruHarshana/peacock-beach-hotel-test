"use client";

import { useTranslations } from "next-intl";
import type { WhatsAppPayload } from "@/lib/whatsapp/open-handoff";

type Props = {
  whatsapp?: WhatsAppPayload | null;
  onOpen?: () => void;
  className?: string;
};

export function WhatsAppSuccessActions({ whatsapp, onOpen, className = "" }: Props) {
  const t = useTranslations("Dining");

  if (!whatsapp) return null;

  if (!whatsapp.configured || !whatsapp.url) {
    return (
      <p className={`mt-4 text-sm leading-6 text-mist ${className}`} role="status">
        {t("whatsappNotConfigured")}
      </p>
    );
  }

  return (
    <div className={`mt-6 flex flex-col gap-3 ${className}`}>
      <a
        href={whatsapp.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => onOpen?.()}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#25D366] px-6 text-[0.58rem] font-medium uppercase tracking-[0.2em] text-white transition-opacity hover:opacity-90"
      >
        {t("openWhatsApp")}
      </a>
      <p className="text-xs leading-5 text-mist">{t("whatsappReviewHint")}</p>
    </div>
  );
}