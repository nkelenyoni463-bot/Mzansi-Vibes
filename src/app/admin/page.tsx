import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { saMonthStartISO } from "@/lib/hours";
import type { Club, Payment, Profile } from "@/lib/types";

export default async function AdminPage() {
  const session = await requireRole(["admin"]);
  if (!session.allowed) redirect("/login?next=/admin");
  const admin = createServiceClient();
  const [{ data: clubs }, { data: users }, { data: payments }, { data: breaches }, { count: activeSubs }] =
    await Promise.all([
      admin.from("clubs").select("*, subscriptions(status), payments(*)").order("created_at", { ascending: false }),
      admin.from("profiles").select("*").order("created_at", { ascending: false }),
      admin.from("payments").select("*, clubs(company_name)").order("payment_date", { ascending: false }),
      admin.from("breach_notifications").select("*").order("created_at", { ascending: false }),
      admin.from("subscriptions").select("*", { count: "exact", head: true }).eq("status", "active"),
    ]);

  const monthStart = saMonthStartISO();
  const monthlyRevenue = ((payments ?? []) as Payment[])
    .filter((p) => p.status === "complete" && p.payment_date && p.payment_date >= monthStart)
    .reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <AdminDashboard
      clubs={(clubs ?? []) as Club[]}
      users={(users ?? []) as Profile[]}
      payments={(payments ?? []) as Payment[]}
      breaches={breaches ?? []}
      metrics={{
        clubs: clubs?.length ?? 0,
        activeSubs: activeSubs ?? 0,
        users: users?.length ?? 0,
        monthlyRevenue,
      }}
    />
  );
}
