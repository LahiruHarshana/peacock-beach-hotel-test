"use client";

import { useTranslations } from "next-intl";

type Props = {
  url: string | null;
  configured?: boolean;
  message: string | null;
  onCopy: () => void;
  copied: boolean;
};

export function EnquiryHandoffActions({ url, configured, message, onCopy, copied }: Props) {
  const t = useTranslations("Enquiry");

  if (message && configured === false) {
    return (
      <p className="mt-3 border border-line bg-canvas px-4 py-3 text-sm text-mist" role="status">
        {t("contactNotConfigured")}
      </p>
    );
  }

  if (!message) return null;

  return (
    <div className="mt-3 border border-line bg-canvas p-4">
      <div className="flex flex-wrap gap-3">
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 w-full items-center justify-center bg-[#25D366] px-6 text-xs font-medium uppercase tracking-wider text-white sm:w-auto"
          >
            {t("openWhatsApp")}
          </a>
        ) : null}
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex min-h-11 items-center border border-line bg-surface px-6 text-xs font-medium uppercase tracking-wider text-paper"
        >
          {copied ? t("copied") : t("copyMessage")}
        </button>
      </div>
      <p className="mt-3 text-xs leading-5 text-mist">{t("whatsappReviewHint")}</p>
      <pre className="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-xs leading-5 text-mist">{message}</pre>
    </div>
  );
}