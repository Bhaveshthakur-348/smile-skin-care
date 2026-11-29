"use client";

import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useGallery } from "@/lib/queries";

/**
 * Before/after results. The request only starts when the section is about to
 * scroll into view, so it never competes with the hero for bandwidth.
 */
export function ResultsGallery() {
  const ref = useRef<HTMLElement>(null);
  const visible = useNearViewport(ref);

  return (
    <section id="results" ref={ref} className="scroll-mt-20 border-t">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <h2 className="text-3xl font-semibold">Results from our patients</h2>
        <p className="mt-3 max-w-xl text-muted-foreground">Shared with consent. Every skin is different, and results vary.</p>
        {visible ? <GalleryGrid /> : <GallerySkeleton />}
      </div>
    </section>
  );
}

function GalleryGrid() {
  const { data, isPending, isError } = useGallery();
  if (isPending) return <GallerySkeleton />;
  if (isError) return <p className="mt-10 text-muted-foreground">Results couldn&apos;t load. Refresh the page to try again.</p>;
  if (data.length === 0) return <p className="mt-10 text-muted-foreground">Patient results will appear here soon.</p>;

  return (
    <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((item) => (
        <li key={item.id}>
          <figure>
            <div className="grid grid-cols-2 gap-1 overflow-hidden rounded-xl">
              <Photo src={item.beforeUrl} label="Before" />
              <Photo src={item.afterUrl} label="After" />
            </div>
            <figcaption className="mt-3 text-sm font-medium">{item.title}</figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}

function Photo({ src, label }: { src: string; label: string }) {
  return (
    <div className="relative aspect-[3/4] bg-muted">
      {/* Plain <img>: static export has no image server; lazy + async decode keep scrolling smooth. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={label} loading="lazy" decoding="async" className="size-full object-cover" />
      <span className="absolute bottom-2 left-2 rounded-md bg-background/90 px-2 py-0.5 text-xs font-medium">{label}</span>
    </div>
  );
}

function GallerySkeleton() {
  return (
    <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="aspect-[3/2] rounded-xl" />
      ))}
    </div>
  );
}

/** True once the element is within ~400px of the viewport (then stays true). */
function useNearViewport(ref: React.RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, near]);
  return near;
}
