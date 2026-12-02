import type { Metadata } from "next";
import { Wine } from "lucide-react";
import { DrinksSearch } from "@/components/drinks/drinks-search";

export const metadata: Metadata = {
  title: "Drinks menus",
  description: "Search drinks and compare prices at participating South African venues.",
};

export default function DrinksPage() {
  return (
    <div className="space-y-7">
      <header className="rounded-3xl border border-[var(--gold-border)] bg-[radial-gradient(ellipse_at_85%_15%,rgba(239,189,76,0.2),transparent_35%),linear-gradient(135deg,#17130c,#050505)] p-6 sm:p-10">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--gold)]"><Wine aria-hidden className="h-4 w-4" /> ZIYAWA drinks</p>
        <h1 className="mt-3 max-w-3xl font-[family-name:var(--font-display)] text-4xl font-bold text-white sm:text-6xl">Find your pour.<br /><span className="text-[var(--gold)]">Find your vibe.</span></h1>
        <p className="mt-4 max-w-2xl text-sm text-zinc-300">Search drinks listed by participating venues and compare their venue-specific prices.</p>
      </header>
      <DrinksSearch />
    </div>
  );
}
