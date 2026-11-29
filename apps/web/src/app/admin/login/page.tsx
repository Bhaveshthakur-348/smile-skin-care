import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/features/admin/login-form";
import { clinic } from "@/lib/clinic";

export const metadata: Metadata = { title: "Staff login", robots: { index: false } };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-muted/40 px-4 py-16">
      <div className="w-full max-w-sm">
        <Link href="/" className="font-heading text-lg font-semibold">
          {clinic.name}
        </Link>
        <h1 className="mt-6 text-2xl font-semibold">Staff login</h1>
        <p className="mt-1 mb-8 text-sm text-muted-foreground">For reception and the doctor.</p>
        <LoginForm />
      </div>
    </main>
  );
}
