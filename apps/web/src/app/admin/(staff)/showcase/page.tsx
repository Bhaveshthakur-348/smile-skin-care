import type { Metadata } from "next";
import { ShowcaseManager } from "@/features/admin/showcase-manager";

export const metadata: Metadata = { title: "Home page cards" };

export default function AdminShowcasePage() {
  return <ShowcaseManager />;
}
