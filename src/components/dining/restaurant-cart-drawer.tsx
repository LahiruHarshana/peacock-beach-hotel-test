"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import { useRestaurantCart } from "@/components/dining/restaurant-cart-context";
import { unitPriceForLine } from "@/components/dining/restaurant-cart-types";
import { whenScrollReady } from "@/lib/motion/lenis-scroll";
import { openWhatsAppHandoff, type WhatsAppPayload } from "@/lib/whatsapp/open-handoff";
import { WhatsAppSuccessActions } from "@/components/dining/whatsapp-success-actions";

const field =
  "mt-2 h-11 w-full rounded-xl border border-line bg-canvas/60 px-3.5 text-sm text-paper placeholder:text-mist/45 transition-colors focus:border-signal focus:outline-none";

export function RestaurantCartDrawer() {
  const t = useTranslations("Dining");
  const locale = useLocale();
  const lang = locale === "ru" ? "ru" : "en";
  const {
    lines,
    subtotal,
    currency,
    drawerOpen,
    closeDrawer,
    updateQuantity,
    removeLine,
    clearCart,
    itemCount,
  } = useRestaurantCart();

  const [guestName, setGuestName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orderCode, setOrderCode] = useState<string | null>(null);
  const [orderTotal, setOrderTotal] = useState<number | null>(null);
  const [reservationCode, setReservationCode] = useState("");
  const [whatsapp, setWhatsapp] = useState<WhatsAppPayload | null>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDrawer();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    let active = true;
    void whenScrollReady().then(({ lenis }) => {
      if (!active) return;
      lenis.stop();
    });
    return () => {
      active = false;
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      void whenScrollReady().then(({ lenis }) => {
        lenis.start();
      });
    };
  }, [drawerOpen, closeDrawer]);

  if (!drawerOpen) return null;

  async function placeOrder(event: FormEvent) {
    event.preventDefault();
    if (lines.length === 0) return;
    setSubmitting(true);
    setMessage("");
    try {
      const response = await fetch("/api/dining/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          guestName,
          email,
          phone,
          notes,
          locale: lang,
          reservationCode: reservationCode.trim() ? reservationCode.trim().toUpperCase() : undefined,
          items: lines.map((line) => ({
            menuItemId: line.menuItemId,
            quantity: line.quantity,
            selections: line.selections,
          })),
        }),
      });
      const body = await response.json();
      if (!body.ok) {
        setMessage(body.error?.message ?? t("error"));
        return;
      }
      const handoff = body.data.whatsapp as WhatsAppPayload | undefined;
      if (handoff?.url) openWhatsAppHandoff(handoff.url);
      setOrderCode(body.data.code);
      setOrderTotal(body.data.total);
      setWhatsapp(handoff ?? null);
      clearCart();
    } catch {
      setMessage(t("error"));
    } finally {
      setSubmitting(false);
    }
  }

  function selectionLabel(
    item: (typeof lines)[number]["item"],
    selections: (typeof lines)[number]["selections"],
  ) {
    return selections
      .map((sel) => {
        const group = item.optionGroups.find((g) => g.id === sel.groupId);
        const choice = group?.choices.find((c) => c.id === sel.choiceId);
        return choice ? choice.name[lang] : "";
      })
      .filter(Boolean)
      .join(", ");
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <button
        type="button"
        className="absolute inset-0 bg-canvas/70 backdrop-blur-[2px]"
        aria-label={t("continueShopping")}
        onClick={closeDrawer}
      />
      <aside
        data-lenis-prevent
        className="relative flex h-dvh max-h-dvh w-full max-w-none flex-col overflow-hidden border-l border-line bg-surface shadow-[-24px_0_80px_rgb(8_43_45_/_0.2)] sm:max-w-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="restaurant-cart-title"
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <h2 id="restaurant-cart-title" className="text-lg font-light tracking-[-0.03em] text-paper">
            {t("cart")} {itemCount > 0 ? `(${itemCount})` : ""}
          </h2>
          <button
            type="button"
            onClick={closeDrawer}
            className="flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-full border border-line text-paper transition-colors hover:border-paper"
            aria-label={t("continueShopping")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {orderCode ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <p className="text-[0.56rem] uppercase tracking-[0.28em] text-signal">{t("orderReceived")}</p>
            <p className="mt-5 break-all text-4xl font-light tracking-[-0.04em] text-paper">{orderCode}</p>
            <p className="mt-5 text-sm leading-7 text-mist">{t("payAtRestaurant", { total: orderTotal ?? 0 })}</p>
            <WhatsAppSuccessActions whatsapp={whatsapp} className="w-full max-w-sm" />
            <Link
              href={`/${locale}/restaurant/manage`}
              className="mt-8 text-[0.58rem] uppercase tracking-[0.22em] text-signal underline underline-offset-4"
              onClick={closeDrawer}
            >
              {t("manageCta")}
            </Link>
            <button
              type="button"
              className="mt-6 text-sm text-mist underline underline-offset-4"
              onClick={() => {
                setOrderCode(null);
                setOrderTotal(null);
                setWhatsapp(null);
                closeDrawer();
              }}
            >
              {t("continueShopping")}
            </button>
          </div>
        ) : (
          <form onSubmit={placeOrder} className="flex min-h-0 flex-1 flex-col">
            <div
              data-lenis-prevent
              className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-6 py-5"
            >
              {lines.length === 0 ? (
                <p className="text-sm leading-7 text-mist" role="status">
                  {t("cartEmpty")}
                </p>
              ) : (
                <ul className="space-y-5">
                  {lines.map((line) => {
                    const unit = unitPriceForLine(line.item, line.selections);
                    const options = selectionLabel(line.item, line.selections);
                    return (
                      <li key={line.key} className="border-b border-line pb-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-paper">{line.item.name[lang]}</p>
                            {options ? <p className="mt-1 text-xs text-mist">{options}</p> : null}
                            <p className="mt-2 text-xs tabular-nums text-mist">
                              {line.item.currency} {unit.toFixed(2)}
                            </p>
                          </div>
                          <p className="shrink-0 text-sm tabular-nums text-paper">
                            {line.item.currency} {(unit * line.quantity).toFixed(2)}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center gap-3">
                          <button
                            type="button"
                            className="flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-full border border-line text-paper"
                            onClick={() => updateQuantity(line.key, -1)}
                            aria-label={t("quantity")}
                          >
                            −
                          </button>
                          <span className="min-w-6 text-center text-sm tabular-nums text-paper">{line.quantity}</span>
                          <button
                            type="button"
                            className="flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-full border border-line text-paper"
                            onClick={() => updateQuantity(line.key, 1)}
                            aria-label={t("quantity")}
                          >
                            +
                          </button>
                          <button
                            type="button"
                            className="ml-auto min-h-[44px] px-2 text-xs uppercase tracking-[0.16em] text-mist underline underline-offset-4"
                            onClick={() => removeLine(line.key)}
                          >
                            {t("remove")}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {lines.length > 0 ? (
                <div className="mt-6 space-y-3 border-t border-line pt-5">
                  <p className="text-xs leading-5 text-mist">{t("payLater")}</p>
                  <label className="block text-[0.56rem] uppercase tracking-[0.22em] text-mist">
                    {t("reservationCodeOptional")}
                    <input
                      className={field}
                      value={reservationCode}
                      onChange={(e) => setReservationCode(e.target.value.toUpperCase())}
                      placeholder={t("reservationCodePlaceholder")}
                      autoComplete="off"
                      maxLength={12}
                    />
                    <span className="mt-1 block text-[0.65rem] normal-case tracking-normal text-mist">{t("reservationCodeHint")}</span>
                  </label>
                  <label className="block text-[0.56rem] uppercase tracking-[0.22em] text-mist">
                    {t("name")}
                    <input className={field} required value={guestName} onChange={(e) => setGuestName(e.target.value)} autoComplete="name" />
                  </label>
                  <label className="block text-[0.56rem] uppercase tracking-[0.22em] text-mist">
                    {t("email")}
                    <input className={field} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                  </label>
                  <label className="block text-[0.56rem] uppercase tracking-[0.22em] text-mist">
                    {t("phone")}
                    <input className={field} required value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
                  </label>
                  <label className="block text-[0.56rem] uppercase tracking-[0.22em] text-mist">
                    {t("notes")}
                    <textarea className={`${field} h-20 resize-none py-2.5`} value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </label>
                </div>
              ) : null}
            </div>

            {lines.length > 0 ? (
              <div className="shrink-0 border-t border-line bg-surface px-6 py-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-mist">{t("subtotal")}</span>
                  <span className="tabular-nums text-paper">
                    {currency} {subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-base">
                  <span className="font-medium text-paper">{t("total")}</span>
                  <span className="font-light tabular-nums text-paper">
                    {currency} {subtotal.toFixed(2)}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-4 inline-flex h-11 min-h-[44px] w-full items-center justify-center rounded-full bg-paper text-[0.58rem] uppercase tracking-[0.22em] text-canvas transition-colors hover:bg-paper/90 disabled:opacity-45"
                >
                  {submitting ? "…" : t("checkout")}
                </button>
                {message ? (
                  <p className="mt-3 text-sm text-paper" role="alert">
                    {message}
                  </p>
                ) : null}
              </div>
            ) : null}
          </form>
        )}
      </aside>
    </div>
  );
}