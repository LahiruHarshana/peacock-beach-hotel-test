"use client";

import { useCallback, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useCinematic } from "@/components/site/motion/use-cinematic";
import { MOTION } from "@/components/site/motion/home/constants";
import { hotelTodayDateString } from "@/lib/admin/timezone";
import { useRestaurantCart } from "@/components/dining/restaurant-cart-context";
import { unitPriceForLine } from "@/components/dining/restaurant-cart-types";
import { openWhatsAppHandoff, type WhatsAppPayload } from "@/lib/whatsapp/open-handoff";
import { WhatsAppSuccessActions } from "@/components/dining/whatsapp-success-actions";

type Slot = { time: string; tables: Array<{ id: string; name: string; seats: number }> };

type SuccessState = {
  reservationCode: string;
  order?: { code: string; total: number; currency: string };
  whatsapp?: WhatsAppPayload;
};

const underlineField =
  "mt-2 h-11 min-h-[44px] w-full rounded-none border-0 border-b border-line bg-transparent px-0 text-sm text-paper placeholder:text-mist/60 transition-colors focus:border-signal focus:outline-none";

export function ReserveForm() {
  const t = useTranslations("Dining");
  const locale = useLocale();
  const lang = locale === "ru" ? "ru" : "en";
  const { lines, subtotal, currency, clearCart } = useRestaurantCart();
  const root = useRef<HTMLDivElement>(null);
  const [date, setDate] = useState("");
  const [guests, setGuests] = useState(2);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [choice, setChoice] = useState<{ time: string; tableId: string } | null>(null);
  const [guestName, setGuestName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState<SuccessState | null>(null);
  const [includePreorder, setIncludePreorder] = useState(true);
  const [pending, setPending] = useState(false);

  const hasCart = lines.length > 0;
  const attachItems = hasCart && includePreorder;

  const animateCards = useCallback((gsap: typeof import("gsap").default) => {
    const container = root.current;
    if (!container) return;
    const cards = gsap.utils.toArray<HTMLElement>("[data-reserve-card]", container);
    if (cards.length === 0) return;

    cards.forEach((card, index) => {
      gsap.fromTo(
        card,
        { y: 28, autoAlpha: 0.25 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.5,
          ease: "power2.out",
          delay: index * 0.06,
          scrollTrigger: {
            trigger: card,
            scroller: document.documentElement,
            start: "top 90%",
            end: "top 55%",
            scrub: 0.65,
          },
        },
      );
    });
  }, []);

  useCinematic(root, animateCards, MOTION);

  async function loadAvailability(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setSuccess(null);
    try {
      const response = await fetch(`/api/dining/availability?date=${date}&guests=${guests}`);
      const body = await response.json();
      if (!body.ok) {
        setSlots([]);
        setMessage(body.error?.message ?? t("error"));
        return;
      }
      setSlots(body.data.slots);
      if (body.data.slots.every((slot: Slot) => slot.tables.length === 0)) setMessage(t("noTables"));
    } catch {
      setMessage(t("error"));
    } finally {
      setPending(false);
    }
  }

  async function reserve(event: React.FormEvent) {
    event.preventDefault();
    if (!choice) return;
    setPending(true);
    setMessage("");
    try {
      const payload: Record<string, unknown> = {
        date,
        guests,
        time: choice.time,
        tableId: choice.tableId,
        guestName,
        email,
        phone,
        notes,
        locale,
      };
      if (attachItems) {
        payload.items = lines.map((line) => ({
          menuItemId: line.menuItemId,
          quantity: line.quantity,
          selections: line.selections,
        }));
      }

      const response = await fetch("/api/dining/reservations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!body.ok) {
        setMessage(body.error?.message ?? t("error"));
        return;
      }
      if (attachItems) clearCart();
      const whatsapp = body.data.whatsapp as WhatsAppPayload | undefined;
      if (whatsapp?.url) openWhatsAppHandoff(whatsapp.url);
      setSuccess({
        reservationCode: body.data.code,
        order: body.data.order,
        whatsapp,
      });
    } catch {
      setMessage(t("error"));
    } finally {
      setPending(false);
    }
  }

  if (success) {
    return (
      <div className="mx-auto max-w-2xl rounded-[20px] border border-line bg-surface p-6 text-center shadow-[0_24px_72px_rgb(8_43_45_/_0.08)] sm:p-10 md:p-14">
        <p className="text-[0.56rem] uppercase tracking-[0.28em] text-signal">
          {success.order ? t("confirmedWithPreorder") : t("confirmed")}
        </p>
        <p className="mt-5 break-all font-light tracking-[-0.04em] text-paper text-[clamp(1.75rem,5vw,4.2rem)]">
          {success.reservationCode}
        </p>
        <p className="mx-auto mt-5 max-w-md text-sm leading-7 text-mist">
          {success.order ? t("saveCodesLinked") : t("saveCode")}
        </p>
        {success.order ? (
          <div className="mx-auto mt-8 max-w-sm rounded-2xl border border-line bg-canvas/40 px-5 py-4 text-left">
            <p className="text-[0.56rem] uppercase tracking-[0.22em] text-mist">{t("linkedOrderCode")}</p>
            <p className="mt-2 break-all text-2xl font-light tracking-[-0.03em] text-paper">{success.order.code}</p>
            <p className="mt-2 text-sm text-mist">
              {success.order.currency} {success.order.total.toFixed(2)} · {t("payLater")}
            </p>
          </div>
        ) : null}
        <WhatsAppSuccessActions whatsapp={success.whatsapp} />
      </div>
    );
  }

  return (
    <div ref={root} className="grid gap-8 sm:gap-10 lg:grid-cols-2 lg:items-start">
      <form
        data-reserve-card
        onSubmit={loadAvailability}
        className="rounded-[20px] border border-line bg-surface p-5 shadow-[0_24px_72px_rgb(8_43_45_/_0.08)] sm:p-6 md:p-8"
      >
        <p className="text-[0.54rem] uppercase tracking-[0.26em] text-signal">01 · {t("findTables")}</p>
        <h2 className="mt-2 text-2xl font-light tracking-[-0.03em] text-paper">{t("reserveTitle")}</h2>

        <div className="mt-6 flex flex-col gap-5">
          <label className="block w-full text-[0.56rem] uppercase tracking-[0.22em] text-mist">
            {t("date")}
            <input
              className={underlineField}
              type="date"
              required
              min={hotelTodayDateString()}
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label className="block w-full text-[0.56rem] uppercase tracking-[0.22em] text-mist">
            {t("guests")}
            <input
              className={underlineField}
              type="number"
              min={1}
              max={30}
              required
              value={guests}
              onChange={(event) => setGuests(Number(event.target.value))}
            />
          </label>
        </div>

        <button
          className="mt-8 inline-flex h-11 min-h-[44px] w-full items-center justify-center rounded-full bg-paper px-8 text-[0.58rem] uppercase tracking-[0.22em] text-canvas transition-colors hover:bg-paper/90 disabled:opacity-45 sm:w-auto"
          disabled={pending}
          type="submit"
        >
          {t("findTables")}
        </button>
      </form>

      <form
        data-reserve-card
        onSubmit={reserve}
        className="rounded-[20px] border border-line bg-surface p-5 shadow-[0_24px_72px_rgb(8_43_45_/_0.08)] sm:p-6 md:p-8"
      >
        <p className="text-[0.54rem] uppercase tracking-[0.26em] text-signal">02 · {t("reservation")}</p>

        {slots.length > 0 ? (
          <div className="mt-5 space-y-4 border-b border-line pb-6">
            {slots.map((slot) => (
              <div key={slot.time}>
                <p className="text-[0.56rem] uppercase tracking-[0.22em] text-mist">{slot.time}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {slot.tables.length === 0 ? (
                    <p className="text-sm text-mist">{t("full")}</p>
                  ) : (
                    slot.tables.map((table) => {
                      const selected = choice?.tableId === table.id && choice.time === slot.time;
                      return (
                        <button
                          key={table.id}
                          type="button"
                          className={`min-h-[44px] rounded-full border px-4 py-2.5 text-xs tracking-wide transition-colors ${
                            selected
                              ? "border-paper bg-paper text-canvas"
                              : "border-line bg-canvas/60 text-paper hover:border-paper/40"
                          }`}
                          onClick={() => setChoice({ time: slot.time, tableId: table.id })}
                        >
                          {table.name} · {table.seats}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {hasCart ? (
          <div className="mt-5 rounded-2xl border border-line bg-canvas/35 p-4" aria-labelledby="preorder-heading">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p id="preorder-heading" className="text-[0.56rem] uppercase tracking-[0.22em] text-signal">
                  {t("preorderSummary")}
                </p>
                <ul className="mt-3 space-y-2 text-sm text-paper">
                  {lines.map((line) => {
                    const unit = unitPriceForLine(line.item, line.selections);
                    return (
                      <li key={line.key} className="flex justify-between gap-3">
                        <span className="truncate">
                          {line.quantity} × {line.item.name[lang]}
                        </span>
                        <span className="shrink-0 tabular-nums text-mist">
                          {line.item.currency} {(unit * line.quantity).toFixed(2)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-sm tabular-nums text-paper">
                  {t("subtotal")}: {currency} {subtotal.toFixed(2)}
                </p>
              </div>
            </div>
            <label className="mt-4 flex min-h-[44px] cursor-pointer items-center gap-3 border-t border-line pt-4">
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0 accent-paper"
                checked={includePreorder}
                onChange={(event) => setIncludePreorder(event.target.checked)}
              />
              <span className="text-left text-sm leading-snug text-paper">{t("includePreorderWithTable")}</span>
            </label>
            {!includePreorder ? (
              <p className="mt-2 text-xs leading-5 text-mist">{t("reservationTableOnly")}</p>
            ) : (
              <p className="mt-2 text-xs leading-5 text-mist">{t("reservationWithTable")}</p>
            )}
          </div>
        ) : null}

        <div className="mt-5 flex flex-col gap-4">
          <input
            className={underlineField}
            placeholder={t("name")}
            required
            value={guestName}
            onChange={(event) => setGuestName(event.target.value)}
          />
          <input
            className={underlineField}
            type="email"
            placeholder={t("email")}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <input
            className={underlineField}
            placeholder={t("phone")}
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
          <textarea
            className={`${underlineField} h-20 resize-none py-2.5`}
            placeholder={t("notes")}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>

        <button
          className="mt-7 inline-flex h-11 min-h-[44px] w-full items-center justify-center rounded-full bg-paper text-[0.58rem] uppercase tracking-[0.22em] text-canvas transition-colors hover:bg-paper/90 disabled:opacity-45"
          disabled={pending || !choice}
          type="submit"
        >
          {attachItems ? t("reserveWithPreorder") : t("reserve")}
        </button>

        {message ? (
          <p className="mt-4 text-sm text-paper" role="status">
            {message}
          </p>
        ) : null}
      </form>
    </div>
  );
}