import type { Metadata, Viewport } from "next";
import { Figtree, Literata } from "next/font/google";
import type { CSSProperties, ReactNode } from "react";
import { clinic } from "@/lib/clinic";
import { Providers } from "./providers";
import "./globals.css";

/*
 * Fonts are self-hosted by next/font at build time: no request to Google at
 * runtime, no layout shift (size-adjusted fallbacks), and `swap` so text is
 * visible immediately.
 */
const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });
const literata = Literata({ subsets: ["latin"], variable: "--font-literata", display: "swap", weight: ["500", "600"] });

export const metadata: Metadata = {
  title: { default: `${clinic.name} | Dermatologist`, template: `%s | ${clinic.name}` },
  description: clinic.description,
  openGraph: { title: clinic.name, description: clinic.description, type: "website" },
  formatDetection: { telephone: true },
};

export const viewport: Viewport = {
  themeColor: "#f1ede9",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // Per-clinic brand colour flows into every shadcn component via --primary.
  const brand = { "--primary": clinic.brandColor, "--ring": clinic.brandColor } as CSSProperties;

  return (
    <html lang="en" className={`${figtree.variable} ${literata.variable} antialiased`} style={brand}>
      <body className="flex min-h-dvh flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
