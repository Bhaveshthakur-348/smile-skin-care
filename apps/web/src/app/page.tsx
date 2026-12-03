import { MobileBookBar } from "@/components/site/mobile-book-bar";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { Doctor, Hero, Treatments, Visit } from "@/features/home/sections";
import { ResultsGallery } from "@/features/home/results-gallery";
import { TreatmentShowcase } from "@/features/home/treatment-showcase";

/** Home page: pre-rendered at build time; only the seat card, treatment carousel and gallery hydrate. */
export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <TreatmentShowcase />
        <Treatments />
        <Doctor />
        <ResultsGallery />
        <Visit />
      </main>
      <SiteFooter />
      <MobileBookBar />
    </>
  );
}
