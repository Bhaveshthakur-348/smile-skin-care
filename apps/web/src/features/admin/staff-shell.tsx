"use client";

import { useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Images, LayoutPanelLeft, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api";
import { clinic } from "@/lib/clinic";
import { useMe } from "@/lib/queries";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin/", label: "Appointments", icon: CalendarDays },
  { href: "/admin/showcase/", label: "Home cards", icon: LayoutPanelLeft },
  { href: "/admin/gallery/", label: "Gallery", icon: Images },
];

/**
 * Frame for every staff page + client-side login guard.
 *
 * The guard only decides what to SHOW. Real protection is on the API: every
 * /api/admin/* call checks the session cookie, so a static HTML page leaks nothing.
 */
export function StaffShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const me = useMe();
  const loggedOut = me.error instanceof ApiError && me.error.status === 401;

  useEffect(() => {
    if (loggedOut) router.replace("/admin/login/");
  }, [loggedOut, router]);

  async function logout() {
    await api.logout().catch(() => {});
    qc.clear(); // drop every cached patient record from memory
    router.replace("/admin/login/");
  }

  return (
    <div className="flex min-h-dvh flex-col bg-muted/40">
      <header className="sticky top-0 z-30 border-b bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link href="/admin/" className="font-heading font-semibold">
            {clinic.name}
          </Link>
          <nav aria-label="Staff" className="flex gap-1">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
                  pathname === href && "bg-muted font-medium text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {me.data && <span className="hidden text-sm text-muted-foreground sm:inline">{me.data.name}</span>}
            <Button variant="ghost" size="sm" onClick={logout}>
              <LogOut /> Log out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {me.data ? (
          children
        ) : me.isError && !loggedOut ? (
          <p className="text-muted-foreground">Couldn&apos;t reach the server. Check the connection and reload.</p>
        ) : (
          <ShellSkeleton />
        )}
      </main>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-3 sm:grid-cols-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-96" />
    </div>
  );
}
