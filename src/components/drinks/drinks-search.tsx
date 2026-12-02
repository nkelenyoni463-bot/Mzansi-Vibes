"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { DrinkCards } from "@/components/drinks/drink-cards";
import { DRINK_CATEGORIES } from "@/lib/drinks";
import type { DrinkCategory, VenueDrink } from "@/lib/types";

export function DrinksSearch() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<DrinkCategory | "">("");
  const [drinks, setDrinks] = useState<VenueDrink[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (category) params.set("category", category);
      try {
        const response = await fetch(`/api/drinks?${params}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not search drinks.");
        setDrinks(result.drinks ?? []);
      } catch (requestError) {
        if (requestError instanceof Error && requestError.name !== "AbortError") {
          setError(requestError.message);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, category]);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_18rem]">
        <label className="relative grid gap-1 text-sm text-zinc-300">
          Search by drink or brand
          <Search aria-hidden className="absolute left-3 top-9 h-4 w-4 text-zinc-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="e.g. Castle Lager"
            className="h-11 rounded-xl border border-[var(--gold-border)] bg-[#111] pl-10 pr-3 text-white placeholder:text-zinc-500"
          />
        </label>
        <label className="grid gap-1 text-sm text-zinc-300">
          Drink category
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value as DrinkCategory | "")}
            className="h-11 rounded-xl border border-[var(--gold-border)] bg-[#111] px-3 text-white"
          >
            <option value="">All categories</option>
            {DRINK_CATEGORIES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-500/30 p-4 text-sm text-red-200">{error}</p>}
      {loading && drinks.length === 0 ? (
        <p role="status" className="text-sm text-zinc-400">Loading drinks…</p>
      ) : <DrinkCards drinks={drinks} />}
      <p className="text-xs text-zinc-500">Prices and availability are set by each venue. ZIYAWA does not sell or deliver alcohol.</p>
    </div>
  );
}
