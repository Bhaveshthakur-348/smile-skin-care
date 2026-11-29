import { MobileBookBar } from "@/components/site/mobile-book-bar";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { Doctor, Hero, Treatments, Visit } from "@/features/home/sections";
import { ResultsGallery } from "@/features/home/results-gallery";

/** Home page: pre-rendered at build time; only the seat card and gallery hydrate. */
export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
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
