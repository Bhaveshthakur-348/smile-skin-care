"use client";

/**
 * "Signature treatments & programmes" carousel.
 *
 * The cards are managed by staff at /admin/showcase/ and fetched from the API
 * (served from KV, so it's fast and doesn't wake the database).
 *
 * - A row of tall cards that scrolls sideways (native scroll + snap, so touch,
 *   trackpad and keyboard all work without a carousel library).
 * - The "+" on a card widens it in place and reveals the summary, the doctor
 *   and the benefits. Only one card is open at a time.
 * - A toggle switches between single treatments and multi-week programmes.
 *   A kind with no published cards is left out; with no cards at all the
 *   section hides itself.
 *
 * Smoothness notes:
 * - Each content layer has a FIXED width (collapsed or open), and the card
 *   only clips it while its own width animates. Text never re-wraps mid-animation,
 *   which is what usually makes "expanding card" effects look janky.
 * - While loading, placeholder cards of the same size hold the space (no layout jump).
 * - Scroll position checks for the arrow buttons run at most once per frame.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Check, MessageCircle, Plus } from "lucide-react";
import { SHOWCASE_KINDS, type ShowcaseCard, type ShowcaseKind } from "@smile/shared";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  ShowcaseBackground,
  ShowcaseDuration,
  ShowcaseHeadline,
  ShowcaseTagPill,
} from "@/components/showcase-visual";
import { clinic, doctorInitials } from "@/lib/clinic";
import { useShowcase } from "@/lib/queries";
import { SHOWCASE_KIND_LABELS } from "@/lib/showcase";

/** Left inset that lines the first card up with the page's max-w-6xl content column. */
const EDGE = "max(1rem, calc((100vw - 72rem) / 2 + 1.5rem))";

/** Card sizes as CSS variables so a card and its fixed-width layers always agree. */
const TRACK_SIZES =
  "[--card-h:30rem] [--card-open:min(calc(100vw-2rem),48rem)] [--card:min(78vw,20rem)] md:[--card-h:34rem]";

export function TreatmentShowcase() {
  const { data, isPending, isError } = useShowcase();
  const [tab, setTab] = useState<ShowcaseKind>("specialty");
  const [openId, setOpenId] = useState<string | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const trackRef = useRef<HTMLUListElement>(null);

  // Cards grouped by kind (the API already returns them in display order).
  const groups = useMemo(() => {
    const out: Record<ShowcaseKind, ShowcaseCard[]> = { specialty: [], programme: [] };
    data?.forEach((card) => out[card.kind].push(card));
    return out;
  }, [data]);
  const kinds = SHOWCASE_KINDS.filter((k) => groups[k].length > 0);
  // If the chosen kind has no cards (e.g. staff hid them all), fall back to one that has.
  const activeKind = groups[tab].length ? tab : (kinds[0] ?? tab);
  const items = groups[activeKind];

  // Show or hide the arrow buttons depending on scroll position (rAF-throttled).
  const updateArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    let frame = 0;
    const onChange = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateArrows);
    };
    onChange();
    el.addEventListener("scroll", onChange, { passive: true });
    // Card widths change when one opens, and the window can resize.
    const observer = new ResizeObserver(onChange);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onChange);
      observer.disconnect();
    };
  }, [updateArrows, activeKind, items.length]);

  // Nothing to show (no cards published, or the API is unreachable): leave the section out.
  if (isError || (!isPending && kinds.length === 0)) return null;

  /** Scroll by roughly one card, in either direction. */
  const scrollByCard = (direction: 1 | -1) => {
    const el = trackRef.current;
    const card = el?.querySelector("li");
    if (!el || !card) return;
    el.scrollBy({ left: direction * (card.getBoundingClientRect().width + 20), behavior: "smooth" });
  };

  const switchTab = (next: ShowcaseKind) => {
    if (next === activeKind) return;
    setTab(next);
    setOpenId(null);
    trackRef.current?.scrollTo({ left: 0 });
  };

  // Escape closes the open card and puts focus back on its "+" button.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !openId) return;
    setOpenId(null);
    document.getElementById(`showcase-toggle-${openId}`)?.focus();
  };

  return (
    <section id="specialties" aria-labelledby="showcase-title" className="scroll-mt-20 border-t py-16 md:py-20">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 sm:px-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 id="showcase-title" className="text-3xl font-semibold md:text-4xl">
            Signature treatments & programmes
          </h2>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Tap <span className="font-medium text-foreground">+</span> on any card to see what it involves and who it
            suits.
          </p>
        </div>

        {/* Segmented toggle, only when both kinds have cards. */}
        {kinds.length > 1 && (
          <div role="tablist" aria-label="Show" className="inline-flex w-fit shrink-0 rounded-full bg-muted p-1">
            {kinds.map((kind) => (
              <button
                key={kind}
                type="button"
                role="tab"
                id={`showcase-tab-${kind}`}
                aria-selected={activeKind === kind}
                aria-controls="showcase-track"
                onClick={() => switchTab(kind)}
                className={cn(
                  "rounded-full px-5 py-2 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  activeKind === kind
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {SHOWCASE_KIND_LABELS[kind]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative mt-10">
        <ul
          ref={trackRef}
          id="showcase-track"
          role={kinds.length > 1 ? "tabpanel" : undefined}
          aria-labelledby={kinds.length > 1 ? `showcase-tab-${activeKind}` : undefined}
          aria-busy={isPending}
          onKeyDown={onKeyDown}
          style={{ paddingInline: EDGE, scrollPaddingInline: EDGE } as CSSProperties}
          className={cn(
            "flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:gap-5",
            TRACK_SIZES,
            "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          )}
        >
          {isPending
            ? Array.from({ length: 4 }, (_, i) => (
                <li key={i} className="h-(--card-h) w-(--card) shrink-0 animate-pulse rounded-3xl bg-muted" />
              ))
            : items.map((card, i) => (
                <ShowcaseCardItem
                  key={card.id}
                  card={card}
                  index={i}
                  open={openId === card.id}
                  onToggle={() => setOpenId((current) => (current === card.id ? null : card.id))}
                />
              ))}
        </ul>

        {/* Arrow buttons for mouse users; touch users just swipe. */}
        <CarouselArrow direction="prev" visible={canPrev} onClick={() => scrollByCard(-1)} />
        <CarouselArrow direction="next" visible={canNext && !isPending} onClick={() => scrollByCard(1)} />
      </div>
    </section>
  );
}

function ShowcaseCardItem({
  card,
  index,
  open,
  onToggle,
}: {
  card: ShowcaseCard;
  index: number;
  open: boolean;
  onToggle: () => void;
}) {
  const cardRef = useRef<HTMLLIElement>(null);
  const detailsId = `showcase-details-${card.id}`;
  const whatsappText = encodeURIComponent(`Hi, I'd like to know more about ${card.tag} at ${clinic.name}.`);

  return (
    <li
      ref={cardRef}
      style={{ width: open ? "var(--card-open)" : "var(--card)", animationDelay: `${index * 60}ms` }}
      // Once the card has finished widening, make sure all of it is on screen.
      onTransitionEnd={(e) => {
        if (open && e.propertyName === "width" && e.target === cardRef.current) {
          cardRef.current.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
        }
      }}
      className={cn(
        "relative h-(--card-h) shrink-0 snap-start overflow-hidden rounded-3xl bg-neutral-800 text-white",
        "transition-[width] duration-500 ease-[cubic-bezier(0.22,0.8,0.24,1)]",
        "animate-in fill-mode-both fade-in slide-in-from-right-6",
      )}
    >
      <ShowcaseBackground icon={card.icon} imageUrl={card.imageUrl} index={index} open={open} eager={index < 4} />

      {/* Extra shading from the left when open, so the text reads on any photo. */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 bg-linear-to-r from-black/65 via-black/35 to-black/10 transition-opacity duration-500",
          open ? "opacity-100" : "opacity-0",
        )}
      />

      {/* Top row: always visible. The pill stays left, the button rides the right edge as the card widens. */}
      <div className="absolute inset-x-5 top-5 z-10 flex items-start justify-between gap-3">
        <ShowcaseTagPill icon={card.icon} tag={card.tag} />
        <button
          type="button"
          id={`showcase-toggle-${card.id}`}
          aria-expanded={open}
          aria-controls={detailsId}
          aria-label={open ? `Close ${card.tag}` : `Open ${card.tag}`}
          onClick={onToggle}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-900 shadow-md transition-transform hover:scale-105 focus-visible:ring-4 focus-visible:ring-white/60 focus-visible:outline-none active:scale-95"
        >
          {/* One icon, rotated 45° to become an ×, so the change animates. */}
          <Plus className={cn("size-5 transition-transform duration-300", open && "rotate-45")} aria-hidden />
        </button>
      </div>

      {/* Closed view: headline at the bottom, fixed to the closed width. */}
      <div
        aria-hidden={open}
        className={cn(
          "absolute bottom-0 left-0 w-(--card) p-6 transition-opacity duration-200",
          open ? "opacity-0" : "opacity-100 delay-200",
        )}
      >
        {card.duration && <ShowcaseDuration text={card.duration} />}
        <ShowcaseHeadline line1={card.headline1} line2={card.headline2} />
      </div>

      {/* Open view: fixed to the open width and clipped while the card widens. `inert` keeps it out of tab order when closed. */}
      <div
        id={detailsId}
        inert={!open}
        className={cn(
          "absolute inset-y-0 left-0 flex w-(--card-open) items-end p-5 pt-20 transition-[opacity,translate] md:p-7",
          open ? "translate-y-0 opacity-100 delay-200 duration-500" : "translate-y-3 opacity-0 duration-150",
        )}
      >
        <div className="grid w-full items-end gap-5 md:grid-cols-[1fr_17rem] md:gap-6">
          <div className="min-w-0">
            {card.duration && <ShowcaseDuration text={card.duration} />}
            <ShowcaseHeadline line1={card.headline1} line2={card.headline2} large />
            <p className="mt-3 line-clamp-4 max-w-md text-sm leading-relaxed text-white/85 md:line-clamp-none md:text-[0.95rem]">
              {card.summary}
            </p>
            {/* Phones: benefits as a short checklist (the side panels are hidden there). */}
            {card.benefits.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-[0.8rem] text-white/90 md:hidden">
                {card.benefits.map((b) => (
                  <li key={b} className="flex gap-2">
                    <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    {b}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild className="h-11 rounded-full bg-white px-5 text-neutral-900 hover:bg-white/90">
                <Link href="/book/">
                  <CalendarDays /> Book a consultation
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                className="h-11 rounded-full px-4 text-white hover:bg-white/15 hover:text-white max-sm:hidden"
              >
                <a
                  href={`https://wa.me/${clinic.contact.whatsapp}?text=${whatsappText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle /> Ask on WhatsApp
                </a>
              </Button>
            </div>
          </div>

          {/* Side panels: doctor + benefits. Frosted so they read on any photo. */}
          <div className="flex flex-col gap-3 max-md:hidden">
            <div className="flex items-center gap-3 rounded-2xl bg-black/30 p-3.5 backdrop-blur-md">
              <span
                aria-hidden
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white font-heading text-base font-semibold text-primary"
              >
                {doctorInitials}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold">{clinic.doctor.name}</p>
                <p className="truncate text-xs text-white/70">{clinic.doctor.qualification}</p>
              </div>
            </div>
            {card.benefits.length > 0 && (
              <div className="rounded-2xl bg-black/30 p-4 backdrop-blur-md">
                <h3 className="font-sans text-sm font-semibold">Benefits</h3>
                <ul className="mt-2 divide-y divide-white/15 text-[0.8rem] leading-snug text-white/85">
                  {card.benefits.map((b) => (
                    <li key={b} className="py-2 last:pb-0">
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

function CarouselArrow({
  direction,
  visible,
  onClick,
}: {
  direction: "prev" | "next";
  visible: boolean;
  onClick: () => void;
}) {
  const Icon = direction === "prev" ? ArrowLeft : ArrowRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={direction === "prev" ? "Previous cards" : "More cards"}
      tabIndex={visible ? 0 : -1}
      className={cn(
        "absolute top-1/2 z-20 hidden size-14 -translate-y-1/2 items-center justify-center rounded-full bg-background/80 text-foreground shadow-lg backdrop-blur-md transition-opacity duration-300 hover:bg-background md:flex",
        direction === "prev" ? "left-4" : "right-6",
        visible ? "opacity-100" : "pointer-events-none opacity-0",
      )}
    >
      <Icon className="size-6" aria-hidden />
    </button>
  );
}
