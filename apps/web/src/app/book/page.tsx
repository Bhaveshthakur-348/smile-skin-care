import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { BookingFlow, BookingSkeleton } from "@/features/booking/booking-flow";
import { clinic } from "@/lib/clinic";

export const metadata: Metadata = {
  title: "Book an appointment",
  description: `Book a morning, afternoon or evening slot at ${clinic.name}. Get your token on WhatsApp.`,
};

export default function BookPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 md:py-14">
        <h1 className="text-3xl font-semibold sm:text-4xl">Book an appointment</h1>
        <p className="mt-3 text-muted-foreground">Takes about a minute. No account needed.</p>
        <div className="mt-10">
          {/* useSearchParams needs a Suspense boundary in a static export. */}
          <Suspense fallback={<BookingSkeleton />}>
            <BookingFlow />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
