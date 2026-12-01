"use client";

import { useCallback, useId, useRef, useState } from "react";
import { EventsBody, EventsSceneLabel } from "@/components/site/events/events-ui";
import { useCinematic } from "@/components/site/motion/use-cinematic";
import { MOTION } from "@/components/site/motion/home/constants";
import { cn } from "@/lib/utils";

export type ContactFaqItem = {
  id: string;
  index: string;
  question: string;
  answer: string;
};

export function ContactFaq({
  scene,
  eyebrow,
  title,
  lead,
  items,
}: {
  scene: string;
  eyebrow: string;
  title: string;
  lead: string;
  items: ContactFaqItem[];
}) {
  const root = useRef<HTMLElement>(null);
  const listId = useId();
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  const setup = useCallback((gsap: typeof import("gsap").default) => {
    const section = root.current;
    if (!section) return;
    const rows = section.querySelectorAll<HTMLElement>("[data-contact-faq-row]");
    gsap.fromTo(
      rows,
      { y: 20, autoAlpha: 0 },
      {
        y: 0,
        autoAlpha: 1,
        stagger: 0.08,
        ease: "power2.out",
        scrollTrigger: {
          trigger: section,
          start: "top 82%",
          end: "top 45%",
          scrub: 0.35,
        },
      },
    );
  }, []);

  useCinematic(root, setup, MOTION);

  return (
    <section
      ref={root}
      id="faq"
      className="scroll-mt-24 border-t border-line bg-canvas px-[5vw] py-20 md:px-[7vw] md:py-28"
      aria-labelledby={`${listId}-title`}
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
          <EventsSceneLabel className="text-signal">{scene}</EventsSceneLabel>
          <p className="mt-3 text-[0.58rem] uppercase tracking-[0.24em] text-mist">{eyebrow}</p>
          <h2
            id={`${listId}-title`}
            className="mt-4 text-[clamp(2rem,3.2vw,2.75rem)] font-light leading-[1.02] tracking-[-0.045em] text-paper"
          >
            {title}
          </h2>
          <EventsBody className="mt-4 max-w-sm text-mist md:mt-5">{lead}</EventsBody>
        </div>

        <h3 className="sr-only">{title}</h3>
        <ul id={listId} className="flex flex-col gap-3 lg:col-span-8" role="list">
          {items.map((item) => {
            const open = openId === item.id;
            const panelId = `${listId}-${item.id}`;
            return (
              <li key={item.id} data-contact-faq-row role="listitem">
                <div
                  className={cn(
                    "overflow-hidden rounded-2xl border bg-surface transition-[border-color,box-shadow] duration-300",
                    open
                      ? "border-paper/20 shadow-[0_24px_64px_rgb(8_43_45_/_0.08)]"
                      : "border-line shadow-[0_8px_32px_rgb(8_43_45_/_0.04)] hover:border-paper/12",
                  )}
                >
                  <button
                    type="button"
                    className="flex w-full items-start gap-4 px-5 py-5 text-left md:gap-5 md:px-6 md:py-6"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setOpenId((current) => (current === item.id ? null : item.id))}
                  >
                    <span
                      className="mt-0.5 shrink-0 text-[0.58rem] font-medium tabular-nums tracking-[0.22em] text-signal"
                      aria-hidden="true"
                    >
                      {item.index}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[1.05rem] font-light leading-snug tracking-[-0.02em] text-paper md:text-lg md:leading-7">
                        {item.question}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "mt-1 flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-paper transition-transform duration-300",
                        open && "rotate-45 border-paper/25 bg-paper text-canvas",
                      )}
                      aria-hidden="true"
                    >
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75">
                        <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                      </svg>
                    </span>
                  </button>
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={`${panelId}-q`}
                    className={cn(
                      "grid transition-[grid-template-rows] duration-500 ease-halden",
                      open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                    )}
                  >
                    <div className="overflow-hidden">
                      <div className="border-t border-line/80 px-5 pb-6 pt-4 md:px-6 md:pb-7 md:pt-5">
                        <span id={`${panelId}-q`} className="sr-only">
                          {item.question}
                        </span>
                        <EventsBody className="md:pl-[calc(0.58rem+1.25rem+0.25rem)] text-sm leading-7 text-mist">
                          {item.answer}
                        </EventsBody>
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}