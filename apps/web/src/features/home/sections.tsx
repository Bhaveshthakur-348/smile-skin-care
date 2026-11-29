/**
 * Static home page sections. All Server Components: rendered to HTML at
 * build time and shipped with no JavaScript.
 */
import Link from "next/link";
import { Droplet, Heart, MapPin, MessageCircle, Phone, Scissors, Shield, Sparkles, Sun, type LucideIcon } from "lucide-react";
import type { ServiceConfig } from "@smile/shared";
import { Button } from "@/components/ui/button";
import { clinic } from "@/lib/clinic";
import { NextSlots } from "./next-slots";

const ICONS: Record<ServiceConfig["icon"], LucideIcon> = {
  sparkles: Sparkles,
  droplet: Droplet,
  sun: Sun,
  scissors: Scissors,
  shield: Shield,
  heart: Heart,
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function Hero() {
  const totalSeats = clinic.slots.reduce((n, s) => n + s.capacity, 0);
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-16 sm:px-6 md:grid-cols-[1.1fr_1fr] md:gap-14 md:pt-20 md:pb-24">
      <div>
        <h1 className="text-4xl leading-[1.08] font-semibold sm:text-5xl lg:text-[3.5rem]">
          See a skin specialist at a time that suits you.
        </h1>
        <p className="mt-5 max-w-[34rem] text-lg leading-relaxed text-muted-foreground">
          Pick a morning, afternoon or evening slot. Your token number arrives on WhatsApp, so you know exactly when to
          come in. {clinic.doctor.name} sees up to {totalSeats} patients a day.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="h-12 px-6 text-base">
            <Link href="/book/">Book a slot</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base">
            <a href={`https://wa.me/${clinic.contact.whatsapp}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle /> Ask on WhatsApp
            </a>
          </Button>
        </div>
      </div>
      <NextSlots />
    </section>
  );
}

export function Treatments() {
  return (
    <section id="treatments" className="scroll-mt-20 border-t">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <h2 className="text-3xl font-semibold">What we treat</h2>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Not sure which applies to you? Book a consultation and describe the problem; the doctor will advise.
        </p>
        {/* A plain two-column list, not cards: these are read, not clicked. */}
        <ul className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {clinic.services.map((s) => {
            const Icon = ICONS[s.icon];
            return (
              <li key={s.title} className="flex gap-4">
                <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div>
                  <h3 className="font-sans text-base font-semibold">{s.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.description}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function Doctor() {
  const { doctor } = clinic;
  const initials = doctor.name.replace(/^Dr\.?\s*/i, "").split(/\s+/).map((p) => p[0]).join("").slice(0, 2);
  return (
    <section id="doctor" className="scroll-mt-20 bg-secondary/60">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-16 sm:px-6 md:grid-cols-[auto_1fr] md:gap-14 md:py-20">
        <div
          aria-hidden
          className="flex size-36 items-center justify-center rounded-full bg-background font-heading text-5xl font-semibold text-primary md:size-48 md:text-6xl"
        >
          {initials}
        </div>
        <div className="max-w-2xl">
          <h2 className="text-3xl font-semibold">{doctor.name}</h2>
          <p className="mt-2 font-medium text-secondary-foreground">
            {doctor.qualification}, {doctor.experienceYears} years in practice
          </p>
          <p className="mt-5 font-heading text-lg leading-[1.7]">{doctor.bio}</p>
        </div>
      </div>
    </section>
  );
}

export function Visit() {
  const closed = clinic.closedWeekdays.map((d) => WEEKDAYS[d]).join(", ");
  return (
    <section id="visit" className="scroll-mt-20 border-t">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-20">
        <div>
          <h2 className="text-3xl font-semibold">Visit the clinic</h2>

          <h3 className="mt-8 font-sans text-sm font-semibold text-muted-foreground">Consultation hours</h3>
          <dl className="mt-3 divide-y border-y">
            {clinic.slots.map((s) => (
              <div key={s.id} className="flex justify-between py-3">
                <dt className="font-medium">{s.label}</dt>
                <dd className="text-muted-foreground">{s.time}</dd>
              </div>
            ))}
          </dl>
          {closed && <p className="mt-3 text-sm text-muted-foreground">Closed on {closed}.</p>}

          <ul className="mt-8 space-y-3">
            <li className="flex gap-3">
              <MapPin className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <span>{clinic.contact.address}</span>
            </li>
            <li className="flex gap-3">
              <Phone className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <a className="hover:underline" href={`tel:${clinic.contact.phone.replace(/\s/g, "")}`}>
                {clinic.contact.phone}
              </a>
            </li>
          </ul>
        </div>

        {/* loading="lazy": the map (heavy) only loads when scrolled near. */}
        <iframe
          title={`Map to ${clinic.name}`}
          src={clinic.contact.mapEmbedUrl}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="aspect-[4/3] w-full rounded-2xl border bg-muted md:aspect-auto md:min-h-[420px]"
        />
      </div>
    </section>
  );
}
