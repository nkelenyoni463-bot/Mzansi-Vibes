import type { Metadata } from "next";
import { Radio } from "lucide-react";
import { LiveBroadcastCard } from "@/components/live/live-broadcast-card";
import { createClient } from "@/lib/supabase/server";
import type { PublicLiveBroadcast } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Live venues",
  description: "Watch live performances and venue streams from South African clubs.",
};

export default async function LivePage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("live_public_broadcasts")
    .select("*")
    .order("started_at", { ascending: false, nullsFirst: false })
    .order("scheduled_start_at", { ascending: true, nullsFirst: false });

  return (
    <main className="space-y-7">
      <header className="rounded-3xl border border-[var(--gold-border)] bg-[radial-gradient(ellipse_at_85%_15%,rgba(239,189,76,0.2),transparent_35%),linear-gradient(135deg,#17130c,#050505)] p-6 sm:p-10">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--gold)]">
          <Radio aria-hidden className="h-4 w-4" /> ZIYAWA live
        </p>
        <h1 className="mt-3 max-w-3xl font-[family-name:var(--font-display)] text-4xl font-bold text-white sm:text-6xl">
          Feel the night.<br /><span className="text-[var(--gold)]">Wherever you are.</span>
        </h1>
        <p className="mt-4 max-w-2xl text-sm text-zinc-300">
          Watch live performances and moments from venues around South Africa.
        </p>
      </header>

      {error ? (
        <p role="alert" className="rounded-xl border border-red-500/30 p-4 text-sm text-red-200">
          Could not load live broadcasts: {error.message}
        </p>
      ) : data?.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(data as PublicLiveBroadcast[]).map((broadcast) => (
            <LiveBroadcastCard key={broadcast.id} broadcast={broadcast} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[var(--gold-border)] p-10 text-center">
          <Radio aria-hidden className="mx-auto h-8 w-8 text-[var(--gold)]" />
          <h2 className="mt-3 text-lg font-semibold text-white">Nothing live yet</h2>
          <p className="mt-1 text-sm text-zinc-400">Check back soon for live venue streams and performances.</p>
        </div>
      )}
    </main>
  );
}
