import Link from "next/link";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clinic } from "@/lib/clinic";

/** Public site header. Server Component: zero client JavaScript. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 outline-none">
          <Logo />
          <span className="font-heading text-lg font-semibold tracking-tight">{clinic.name}</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <Link href="/#specialties" className="hover:text-foreground">Treatments</Link>
          <Link href="/#doctor" className="hover:text-foreground">Doctor</Link>
          <Link href="/#results" className="hover:text-foreground">Results</Link>
          <Link href="/#visit" className="hover:text-foreground">Visit</Link>
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="lg" className="hidden sm:inline-flex">
            <a href={`tel:${clinic.contact.phone.replace(/\s/g, "")}`}>
              <Phone /> {clinic.contact.phone}
            </a>
          </Button>
          <Button asChild size="lg">
            <Link href="/book/">Book a slot</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

/** Simple mark: three dots = the three daily slots. Inline SVG, no image request. */
function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <circle cx="9.5" cy="16" r="3" className="fill-primary-foreground" />
      <circle cx="16" cy="16" r="3" className="fill-primary-foreground" />
      <circle cx="22.5" cy="16" r="3" fill="none" strokeWidth="1.6" className="stroke-primary-foreground" />
    </svg>
  );
}
