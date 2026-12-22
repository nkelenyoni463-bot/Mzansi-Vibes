import Image from "next/image";
import Link from "next/link";
import type { PublicLiveBroadcast } from "@/lib/types";

export function LiveBroadcastCard({ broadcast }: { broadcast: PublicLiveBroadcast }) {
  const isLive = broadcast.status === "LIVE" || broadcast.status === "RECONNECTING";

  return (
    <Link
      href={`/live/${broadcast.id}`}
      className="group overflow-hidden rounded-2xl border border-[var(--gold-border)] bg-[#111] transition hover:border-[var(--gold)]"
    >
      <div className="relative aspect-video bg-zinc-900">
        {broadcast.poster_url ? (
          <Image
            src={broadcast.poster_url}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover transition group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-4xl text-[var(--gold)]" aria-hidden>
            ▶
          </div>
        )}
        <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${isLive ? "bg-red-600 text-white" : "bg-black/75 text-[var(--gold)]"}`}>
          {isLive ? "Live now" : "Scheduled"}
        </span>
      </div>
      <div className="space-y-1 p-4">
        <h2 className="font-[family-name:var(--font-display)] text-xl text-white">{broadcast.title}</h2>
        <p className="text-sm text-[var(--gold)]">{broadcast.club_name} · {broadcast.city}</p>
        {broadcast.scheduled_start_at && (
          <p className="text-xs text-zinc-400">
            {new Date(broadcast.scheduled_start_at).toLocaleString("en-ZA", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        )}
      </div>
    </Link>
  );
}
