import type { Metadata } from "next";
import { GalleryManager } from "@/features/admin/gallery-manager";

export const metadata: Metadata = { title: "Gallery" };

export default function AdminGalleryPage() {
  return <GalleryManager />;
}
