import type { ShowcaseInput, ShowcaseKind, ShowcaseStarter } from "@smile/shared";
import { clinic } from "@/lib/clinic";

/** Display names for the two kinds of card (dashboard + home page toggle). */
export const SHOWCASE_KIND_LABELS: Record<ShowcaseKind, string> = {
  specialty: "Specialties",
  programme: "Programmes",
};

/** Singular names, for the "Type" choice in the card editor. */
export const SHOWCASE_KIND_SINGULAR: Record<ShowcaseKind, string> = {
  specialty: "Specialty",
  programme: "Programme",
};

const toInput =(kind: ShowcaseKind, s: ShowcaseStarter): ShowcaseInput => ({
  kind,
  tag: s.tag,
  icon: s.icon,
  headline1: s.headline[0],
  headline2: s.headline[1],
  summary: s.summary,
  benefits: s.benefits,
  duration: s.duration ?? "",
  published: true,
});

/**
 * The clinic's ready-made cards (from clinics.ts) as dashboard form data.
 * Offered once, when the clinic has no cards yet, so staff can start by editing
 * instead of typing everything from scratch.
 */
export function starterShowcaseInputs(): ShowcaseInput[] {
  return [
    ...clinic.starterShowcase.specialties.map((s) => toInput("specialty", s)),
    ...clinic.starterShowcase.programmes.map((s) => toInput("programme", s)),
  ];
}
