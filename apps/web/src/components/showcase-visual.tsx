/**
 * The look of a home page showcase card, shared by the website carousel and
 * the dashboard preview so staff see exactly what patients will see.
 */
import {
  Clock,
  Droplet,
  FlaskConical,
  Gem,
  Heart,
  Sparkles,
  Sprout,
  Sun,
  Syringe,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ShowcaseIcon } from "@smile/shared";
import { cn } from "@/lib/utils";

export const SHOWCASE_ICON_COMPONENTS: Record<ShowcaseIcon, LucideIcon> = {
  sparkles: Sparkles,
  flask: FlaskConical,
  syringe: Syringe,
  zap: Zap,
  droplet: Droplet,
  sun: Sun,
  sprout: Sprout,
  heart: Heart,
  gem: Gem,
};

/** Names shown in the dashboard icon picker. */
export const SHOWCASE_ICON_LABELS: Record<ShowcaseIcon, string> = {
  sparkles: "Sparkles",
  flask: "Flask (peels)",
  syringe: "Syringe (injections, PRP)",
  zap: "Lightning (laser)",
  droplet: "Droplet (hydration)",
  sun: "Sun (pigmentation)",
  sprout: "Sprout (hair)",
  heart: "Heart",
  gem: "Gem",
};

/**
 * Background for cards without a photo: a deep base colour with a soft glow,
 * cycled per card so neighbours never match. All tones are dark enough for
 * white text to pass contrast.
 */
const TONES: Array<[base: string, glow: string]> = [
  ["oklch(0.35 0.06 188)", "oklch(0.56 0.08 175)"], // aloe teal
  ["oklch(0.38 0.07 28)", "oklch(0.64 0.09 35)"], // calamine clay
  ["oklch(0.36 0.04 65)", "oklch(0.6 0.06 75)"], // warm sand
  ["oklch(0.33 0.04 230)", "oklch(0.55 0.06 210)"], // slate
];

interface BackgroundProps {
  icon: ShowcaseIcon;
  imageUrl: string | null;
  /** Position in the row: picks the fallback tone. */
  index: number;
  /** Open cards move the faint icon left and zoom the photo out slightly. */
  open?: boolean;
  /** Load the photo right away (first cards on screen) instead of lazily. */
  eager?: boolean;
}

/** Photo (if any) or tinted fallback, plus the bottom shading the headline sits on. */
export function ShowcaseBackground({ icon, imageUrl, index, open = false, eager = false }: BackgroundProps) {
  const Icon = SHOWCASE_ICON_COMPONENTS[icon];
  const [base, glow] = TONES[index % TONES.length]!;
  return (
    <>
      {imageUrl ? (
        // Plain <img>: photos come from the API (R2) at their final size, so Next's optimiser adds nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className={cn(
            "absolute inset-0 size-full object-cover transition-transform duration-700",
            open ? "scale-100" : "scale-105",
          )}
        />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background: `radial-gradient(90% 60% at 85% 15%, ${glow} 0%, transparent 70%), radial-gradient(70% 50% at 0% 100%, ${glow} 0%, transparent 75%), ${base}`,
          }}
        >
          <Icon
            strokeWidth={0.6}
            className={cn(
              "absolute top-24 size-64 text-white/15 transition-[right] duration-500",
              open ? "right-[min(18rem,40%)]" : "-right-10",
            )}
          />
        </div>
      )}
      {/* Bottom shading so white text reads on any photo. */}
      <div aria-hidden className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent" />
    </>
  );
}

export function ShowcaseTagPill({ icon, tag }: { icon: ShowcaseIcon; tag: string }) {
  const Icon = SHOWCASE_ICON_COMPONENTS[icon];
  return (
    <span className="inline-flex max-w-full items-center gap-2 truncate rounded-full bg-white/15 px-4 py-2 text-sm font-medium backdrop-blur-md">
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{tag}</span>
    </span>
  );
}

export function ShowcaseHeadline({ line1, line2, large = false }: { line1: string; line2: string; large?: boolean }) {
  return (
    <p className={cn("font-heading leading-tight font-medium", large ? "text-[1.7rem] md:text-3xl" : "text-[1.4rem]")}>
      {line1}
      {line2 && (
        <>
          <br />
          <em>{line2}</em>
        </>
      )}
    </p>
  );
}

export function ShowcaseDuration({ text }: { text: string }) {
  return (
    <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-white/80">
      <Clock className="size-3.5" aria-hidden /> {text}
    </p>
  );
}
