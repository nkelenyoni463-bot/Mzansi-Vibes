import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Radio } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { PublicLiveBroadcast } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function LiveBroadcastPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("live_public_broadcasts")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load live broadcast: ${error.message}`);
  if (!data) notFound();

  const broadcast = data as PublicLiveBroadcast;
  const isLive = broadcast.status === "LIVE" || broadcast.status === "RECONNECTING";
  const customerCode = process.env.CLOUDFLARE_STREAM_CUSTOMER_CODE;
  const playbackId = broadcast.provider_playback_id;

  return (
    <article className="mx-auto max-w-5xl space-y-5">
      <Link href="/live" className="inline-flex items-center gap-2 text-sm text-[var(--gold)]">
        <ArrowLeft aria-hidden className="h-4 w-4" /> All live broadcasts
      </Link>
      <header className="space-y-2">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[var(--gold)]">
          <Radio aria-hidden className="h-4 w-4" />
          {isLive ? "Live now" : "Scheduled"} · {broadcast.club_name} · {broadcast.city}
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-white sm:text-5xl">{broadcast.title}</h1>
        {broadcast.scheduled_start_at && (
          <p className="text-sm text-zinc-400">
            {new Date(broadcast.scheduled_start_at).toLocaleString("en-ZA", {
              dateStyle: "full",
              timeStyle: "short",
            })}
          </p>
        )}
      </header>

      {isLive ? (
        playbackId && customerCode ? (
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-[var(--gold-border)] bg-black">
            <iframe
              src={`https://customer-${encodeURIComponent(customerCode)}.cloudflarestream.com/${encodeURIComponent(playbackId)}/iframe`}
              title={`${broadcast.title} live stream`}
              className="absolute inset-0 h-full w-full border-0"
              allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
              allowFullScreen
            />
          </div>
        ) : (
          <p role="alert" className="rounded-xl border border-red-500/30 p-4 text-sm text-red-200">
            Live playback is not configured for this site.
          </p>
        )
      ) : (
        <div className="aspect-video rounded-2xl border border-[var(--gold-border)] bg-[#111] p-8 text-center">
          <div className="flex h-full flex-col items-center justify-center">
            <Radio aria-hidden className="h-10 w-10 text-[var(--gold)]" />
            <p className="mt-3 text-lg font-semibold text-white">This broadcast is scheduled</p>
            <p className="mt-1 text-sm text-zinc-400">Come back when the venue goes live.</p>
          </div>
        </div>
      )}

      {broadcast.description && <p className="whitespace-pre-wrap text-zinc-300">{broadcast.description}</p>}
      {broadcast.performer_name && <p className="text-sm text-zinc-400">Featuring {broadcast.performer_name}</p>}
      {broadcast.event_name && <p className="text-sm text-zinc-400">Event: {broadcast.event_name}</p>}
      <p className="text-xs text-zinc-500">
        Live streams are provided by the venue. ZIYAWA does not control broadcast content.
      </p>
    </article>
  );
}
