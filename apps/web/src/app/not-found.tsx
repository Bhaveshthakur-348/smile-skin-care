import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <h1 className="text-3xl font-semibold">This page doesn&apos;t exist</h1>
      <p className="mt-3 text-muted-foreground">The link may be old. You can still book a slot from the home page.</p>
      <div className="mt-8 flex gap-3">
        <Button asChild variant="outline">
          <Link href="/">Go to home</Link>
        </Button>
        <Button asChild>
          <Link href="/book/">Book a slot</Link>
        </Button>
      </div>
    </main>
  );
}
