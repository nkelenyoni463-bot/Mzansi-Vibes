import Image from "next/image";
import Link from "next/link";
import { Wine } from "lucide-react";
import { formatRand } from "@/lib/utils";
import type { VenueDrink } from "@/lib/types";

export function DrinkCards({ drinks }: { drinks: VenueDrink[] }) {
  if (!drinks.length) {
    return <p className="rounded-2xl border border-dashed border-[var(--gold-border)] p-8 text-center text-sm text-zinc-400">No drinks found.</p>;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {drinks.map((drink) => (
        <article key={drink.id} className="overflow-hidden rounded-2xl border border-[var(--gold-border)] bg-[#111]">
          <div className="relative grid aspect-[4/3] place-items-center bg-gradient-to-br from-amber-950/40 to-zinc-950">
            {drink.image_url ? (
              <Image src={drink.image_url} alt={`${drink.brand} ${drink.name}`.trim()} fill unoptimized className="object-contain p-4" />
            ) : <Wine aria-hidden className="h-10 w-10 text-[var(--gold)]" />}
          </div>
          <div className="space-y-2 p-4">
            <p className="text-xs uppercase tracking-wide text-[var(--gold)]">{drink.category}</p>
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-semibold text-white">{[drink.brand, drink.name].filter(Boolean).join(" ")}</h2>
              <strong className="shrink-0 text-[var(--gold)]">{formatRand(Number(drink.price))}</strong>
            </div>
            <p className="text-xs text-zinc-400">
              {drink.package_size}{drink.volume_ml ? ` · ${drink.volume_ml} ml` : ""}
            </p>
            {drink.description && <p className="text-sm text-zinc-300">{drink.description}</p>}
            <p className={`text-xs ${drink.availability ? "text-emerald-300" : "text-zinc-500"}`}>
              {drink.availability ? "Available" : "Currently unavailable"}
            </p>
            {drink.clubs && (
              <Link
                href={`/clubs/${drink.clubs.id}/drinks`}
                className="inline-block pt-1 text-sm text-zinc-200 underline decoration-[var(--gold)] underline-offset-4"
              >
                {drink.clubs.company_name} · {drink.clubs.city}
              </Link>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
