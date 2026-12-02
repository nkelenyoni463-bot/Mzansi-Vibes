"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SA_PROVINCES } from "@/lib/constants";

export function SearchFilters({ compact = false }: { compact?: boolean }) {
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [city, setCity] = useState(params.get("city") ?? "");
  const [province, setProvince] = useState(params.get("province") ?? "");
  const [openNow, setOpenNow] = useState(params.get("open_now") === "1");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (city) sp.set("city", city);
    if (province) sp.set("province", province);
    if (openNow) sp.set("open_now", "1");
    router.push(`/search?${sp.toString()}`);
  }

  return (
    <form onSubmit={submit} className={compact ? "space-y-3" : "space-y-4"}>
      <div className="flex overflow-hidden rounded-full border border-[var(--gold-border)] bg-[#111111]">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--gold)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={compact ? "Search by city, area or venue name..." : "Search lounges by name"}
            className="h-10 rounded-none border-0 bg-transparent pl-10 focus-visible:ring-0"
            aria-label="Search lounges by name, city, or area"
          />
        </div>
        {compact && (
          <Button type="submit" className="h-10 shrink-0 rounded-full px-4">
            Search
          </Button>
        )}
      </div>
      {!compact && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" aria-label="City" />
          <select
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            aria-label="Province"
            className="h-11 rounded-xl border border-[var(--gold-border)] bg-[#111111] px-3 text-sm text-zinc-100"
          >
            <option value="">All provinces</option>
            {SA_PROVINCES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <label className="flex h-11 items-center gap-2 rounded-xl border border-[var(--gold-border)] px-3 text-sm text-zinc-200">
            <input type="checkbox" checked={openNow} onChange={(e) => setOpenNow(e.target.checked)} />
            Open now
          </label>
        </div>
      )}
      {!compact && (
        <Button type="submit" className="w-full sm:w-auto">
          Find the vibe
        </Button>
      )}
    </form>
  );
}
