"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRand } from "@/lib/utils";
import type { Club, Payment, Profile } from "@/lib/types";

type ClubRow = Club & { subscriptions?: { status: string }[]; payments?: Payment[] };

export function AdminDashboard({
  clubs,
  users,
  payments,
  metrics,
  breaches,
}: {
  clubs: ClubRow[];
  users: Profile[];
  payments: (Payment & { clubs?: { company_name: string } | null })[];
  metrics: { clubs: number; activeSubs: number; users: number; monthlyRevenue: number };
  breaches: { id: string; title: string; description: string; status: string; created_at: string }[];
}) {
  const [tab, setTab] = useState("Clubs");
  const router = useRouter();

  async function mutateClub(id: string, patch: Record<string, unknown>) {
    await fetch("/api/admin/clubs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-display)] text-3xl">Admin</h1>
      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ["Clubs", metrics.clubs],
          ["Active subs", metrics.activeSubs],
          ["Users", metrics.users],
          ["Month revenue", formatRand(metrics.monthlyRevenue)],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl border border-[var(--gold-border)] p-4">
            <p className="text-xs uppercase tracking-widest text-[var(--gold)]">{label}</p>
            <p className="mt-1 text-2xl">{value}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {["Clubs", "Users", "Payments", "Featured", "Breaches"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-sm ${tab === t ? "bg-[var(--gold)] text-[#1a1410]" : "border border-[var(--gold-border)] text-[var(--gold)]"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Clubs" && (
        <div className="overflow-x-auto rounded-2xl border border-[var(--gold-border)]">
          <table className="w-full text-left text-sm">
            <thead className="text-[var(--gold)]">
              <tr>
                <th className="p-3">Venue</th>
                <th>Status</th>
                <th>Sub</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {clubs.map((c) => (
                <tr key={c.id} className="border-t border-[var(--gold-border)]">
                  <td className="p-3">{c.company_name}</td>
                  <td>{c.status}</td>
                  <td>{c.subscriptions?.[0]?.status ?? "—"}</td>
                  <td className="space-x-2 p-3">
                    <Button size="sm" variant="outline" onClick={() => mutateClub(c.id, { status: c.status === "suspended" ? "active" : "suspended" })}>
                      {c.status === "suspended" ? "Reactivate" : "Suspend"}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        if (!confirm("Delete this club?")) return;
                        await fetch("/api/admin/clubs", {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: c.id }),
                        });
                        router.refresh();
                      }}
                    >
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "Users" && (
        <ul className="divide-y divide-[var(--gold-border)] rounded-2xl border border-[var(--gold-border)]">
          {users.map((u) => (
            <li key={u.id} className="flex items-center justify-between p-3 text-sm">
              <span>
                {u.first_name} {u.last_name} · {u.email} · {u.role}
              </span>
              <Button
                size="sm"
                variant="danger"
                onClick={async () => {
                  if (!confirm("Delete this user and related data?")) return;
                  await fetch("/api/admin/users", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: u.id }),
                  });
                  router.refresh();
                }}
              >
                Delete
              </Button>
            </li>
          ))}
        </ul>
      )}

      {tab === "Payments" && (
        <div className="overflow-x-auto rounded-2xl border border-[var(--gold-border)]">
          <table className="w-full text-left text-sm">
            <thead className="text-[var(--gold)]">
              <tr>
                <th className="p-3">Date</th>
                <th>Club</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-t border-[var(--gold-border)]">
                  <td className="p-3">{p.payment_date ? new Date(p.payment_date).toLocaleString("en-ZA") : "—"}</td>
                  <td>{p.clubs?.company_name ?? p.club_id}</td>
                  <td>{formatRand(p.amount)}</td>
                  <td>{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "Featured" && (
        <ul className="space-y-2">
          {clubs.map((c) => (
            <li key={c.id} className="flex items-center justify-between rounded-xl border border-[var(--gold-border)] p-3">
              <span>{c.company_name}</span>
              <Button size="sm" variant="outline" onClick={() => mutateClub(c.id, { is_featured: !c.is_featured })}>
                {c.is_featured ? "Unfeature" : "Feature"}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {tab === "Breaches" && (
        <BreachForm existing={breaches} onSaved={() => router.refresh()} />
      )}
    </div>
  );
}

function BreachForm({
  existing,
  onSaved,
}: {
  existing: { id: string; title: string; status: string; created_at: string }[];
  onSaved: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-400">Manual POPIA breach notification workflow (v1).</p>
      <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Input placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
      <Button
        onClick={async () => {
          await fetch("/api/admin/breaches", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title, description, status: "notified" }),
          });
          setTitle("");
          setDescription("");
          onSaved();
        }}
      >
        Log & mark notified
      </Button>
      <ul className="text-sm text-zinc-300">
        {existing.map((b) => (
          <li key={b.id}>
            {b.title} · {b.status} · {new Date(b.created_at).toLocaleDateString("en-ZA")}
          </li>
        ))}
      </ul>
    </div>
  );
}
