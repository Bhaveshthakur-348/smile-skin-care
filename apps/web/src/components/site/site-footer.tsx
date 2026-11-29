import Link from "next/link";
import { clinic } from "@/lib/clinic";

/** Public footer. Server Component. */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t">
      {/* Extra bottom padding on mobile leaves room for the sticky "Book" bar. */}
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 pt-8 pb-24 text-sm text-muted-foreground sm:flex-row sm:justify-between sm:px-6 md:pb-8">
        <p>
          © {new Date().getFullYear()} {clinic.name}. {clinic.contact.address}
        </p>
        <Link href="/admin/" className="hover:text-foreground">
          Staff login
        </Link>
      </div>
    </footer>
  );
}
