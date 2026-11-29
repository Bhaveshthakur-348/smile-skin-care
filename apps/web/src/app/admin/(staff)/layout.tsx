import type { Metadata } from "next";
import type { ReactNode } from "react";
import { StaffShell } from "@/features/admin/staff-shell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Route group "(staff)": every page inside requires login (see StaffShell). */
export default function StaffLayout({ children }: { children: ReactNode }) {
  return <StaffShell>{children}</StaffShell>;
}
