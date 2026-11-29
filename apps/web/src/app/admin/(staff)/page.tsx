import type { Metadata } from "next";
import { AppointmentsBoard } from "@/features/admin/appointments-board";

export const metadata: Metadata = { title: "Appointments" };

export default function AdminHomePage() {
  return <AppointmentsBoard />;
}
