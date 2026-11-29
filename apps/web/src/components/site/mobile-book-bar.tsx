import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clinic } from "@/lib/clinic";

/**
 * Thumb-reachable actions pinned to the bottom of the screen on phones,
 * where most patients arrive (often from a WhatsApp link).
 */
export function MobileBookBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
      <div className="flex gap-2">
        <Button asChild variant="outline" className="h-11 flex-1">
          <a href={`https://wa.me/${clinic.contact.whatsapp}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle /> WhatsApp
          </a>
        </Button>
        <Button asChild className="h-11 flex-[2]">
          <Link href="/book/">Book a slot</Link>
        </Button>
      </div>
    </div>
  );
}
