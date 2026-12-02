import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { PayFastCheckout } from "@/components/payments/payfast-checkout";
import { PendingClubSync } from "@/components/owner/pending-club-sync";
import { Card } from "@/components/ui/card";

export default async function SubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ club?: string }>;
}) {
  const { club } = await searchParams;
  const { user, supabase } = await getSessionUser();
  if (!user || !supabase) redirect("/login?next=/subscribe");

  let venue = null;
  if (club) {
    const { data } = await supabase.from("clubs").select("*").eq("owner_id", user.id).eq("id", club).maybeSingle();
    venue = data;
  }
  if (!venue) {
    const { data } = await supabase.from("clubs").select("*").eq("owner_id", user.id).maybeSingle();
    venue = data;
  }
  if (!venue) {
    return (
      <Card className="mx-auto max-w-lg p-8">
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Activate your listing</h1>
        <div className="mt-6">
          <PendingClubSync />
        </div>
      </Card>
    );
  }

  return (
    <Card className="mx-auto max-w-lg p-8">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">Activate {venue.company_name}</h1>
      <p className="mt-3 text-zinc-300">
        Monthly subscription is R200. Your public profile goes live as soon as PayFast confirms payment.
      </p>
      <div className="mt-6">
        <PayFastCheckout clubId={venue.id} />
      </div>
    </Card>
  );
}
