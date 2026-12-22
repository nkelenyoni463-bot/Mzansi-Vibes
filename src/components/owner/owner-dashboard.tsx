"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Building2, CalendarDays, CreditCard, Crown, Images, Radio, Utensils, Wine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PayFastCheckout } from "@/components/payments/payfast-checkout";
import { SA_PROVINCES, WEEKDAYS, WEEKDAY_LABELS } from "@/lib/constants";
import { formatRand } from "@/lib/utils";
import type { Club, FoodMenuItem, GalleryImage, Payment, Subscription } from "@/lib/types";
import { EventManager } from "@/components/owner/event-manager";

const tabs = ["Profile", "Events", "Food", "Gallery", "Billing"] as const;
const musicGenres = ["Amapiano", "Afrobeats", "House", "Hip-hop", "Gqom", "R&B", "Kwaito", "Jazz", "Other"];
const tabIcons = {
  Profile: Building2,
  Events: CalendarDays,
  Food: Utensils,
  Gallery: Images,
  Billing: CreditCard,
};

export function OwnerDashboard({
  club,
  food,
  gallery,
  subscription,
  payments,
}: {
  club: Club;
  food: FoodMenuItem[];
  gallery: GalleryImage[];
  subscription: Subscription | null;
  payments: Payment[];
}) {
  const [tab, setTab] = useState<(typeof tabs)[number]>("Profile");
  const [form, setForm] = useState(club);
  const [hours, setHours] = useState(club.working_hours || {});
  const [socials, setSocials] = useState(club.social_links || {});
  const [message, setMessage] = useState("");
  const router = useRouter();

  async function saveProfile() {
    if (form.vip_available && (form.vip_price === null || !Number.isFinite(form.vip_price) || form.vip_price < 0)) {
      setMessage("Enter a valid VIP starting price.");
      return;
    }

    const res = await fetch("/api/owner/club", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        working_hours: hours,
        social_links: socials,
        capacity: form.capacity ? Number(form.capacity) : null,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage(json.error || "Could not save.");
      return;
    }
    setMessage("Profile saved.");
    router.refresh();
  }

  async function addFood(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    await fetch("/api/owner/food", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"),
        description: fd.get("description"),
        price: Number(fd.get("price")),
      }),
    });
    form.reset();
    router.refresh();
  }

  async function upload(kind: "cover" | "gallery" | "food-cover", file: File) {
    const fd = new FormData();
    fd.set("file", file);
    fd.set("kind", kind);
    const res = await fetch("/api/owner/gallery", { method: "POST", body: fd });
    const json = await res.json().catch(() => ({}));
    const messages = {
      cover: "Cover updated.",
      gallery: "Photo added.",
      "food-cover": "Food page cover updated.",
    };
    setMessage(res.ok ? messages[kind] : json.error || "Upload failed.");
    if (res.ok && json.url) {
      if (kind === "cover") setForm((current) => ({ ...current, cover_image_url: json.url }));
      if (kind === "food-cover") setForm((current) => ({ ...current, food_cover_image_url: json.url }));
    }
    if (res.ok) router.refresh();
  }

  async function cancelSub() {
    if (!confirm("Cancel subscription at the end of the billing period?")) return;
    await fetch("/api/payfast/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clubId: club.id }),
    });
    router.refresh();
  }

  return (
    <div className="owner-dashboard">
      <section className="owner-dashboard-hero">
        {form.cover_image_url && (
          <Image
            src={form.cover_image_url}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 1152px"
            className="owner-dashboard-hero-image"
            priority
          />
        )}
        <div className="owner-dashboard-hero-overlay" />
        <div className="owner-dashboard-hero-content">
          <p className="owner-dashboard-eyebrow"><span /> VENUE CONTROL ROOM</p>
          <h1>Your venue.<br /><span>Your vibe.</span></h1>
          <p className="owner-dashboard-venue">{club.company_name}</p>
          <div className="owner-dashboard-status">
            <span>{club.status.replace(/_/g, " ")}</span>
            <span>Subscription · {subscription?.status ?? "none"}</span>
          </div>
        </div>
      </section>

      <div className="owner-dashboard-overview">
        <div><Utensils aria-hidden /><span>Food items</span><strong>{food.length}</strong></div>
        <div><Images aria-hidden /><span>Gallery photos</span><strong>{gallery.length}</strong></div>
        <div className="owner-dashboard-overview-action">
          <span>{club.status === "active" ? "Your listing is live" : "Finish setting up your listing"}</span>
          <Link href="/dashboard/drinks" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--gold)] underline underline-offset-4">
            <Wine aria-hidden className="h-4 w-4" /> Manage drinks menu
          </Link>
          <Link href="/dashboard/live" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--gold)] underline underline-offset-4">
            <Radio aria-hidden className="h-4 w-4" /> Manage live broadcasts
          </Link>
          {club.status !== "active" && <PayFastCheckout clubId={club.id} />}
        </div>
      </div>

      <nav className="owner-dashboard-tabs" aria-label="Owner dashboard sections">
        {tabs.map((t) => {
          const Icon = tabIcons[t];
          return (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              className={tab === t ? "is-active" : ""}
            >
              <Icon aria-hidden />
              {t}
            </button>
          );
        })}
      </nav>

      {tab === "Events" && <EventManager />}

      {tab === "Profile" && (
        <div className="owner-dashboard-panel owner-profile-grid grid gap-4 md:grid-cols-2">
          <div className="owner-profile-intro md:col-span-2">
            <p className="owner-dashboard-eyebrow">VENUE PROFILE</p>
            <h2>Make a great first impression</h2>
            <p>Give guests the details they need to picture their next night out.</p>
          </div>
          <div className="md:col-span-2">
            <Label>Venue name</Label>
            <Input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
          </div>
          <div className="md:col-span-2">
            <Label>Description</Label>
            <Textarea value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="md:col-span-2">
            <Label>Address</Label>
            <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <Label>City</Label>
            <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div>
            <Label>Province</Label>
            <select
              className="h-11 w-full rounded-xl border border-[var(--gold-border)] bg-[#111111] px-3 text-zinc-100"
              value={form.province}
              onChange={(e) => setForm({ ...form, province: e.target.value })}
            >
              {SA_PROVINCES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <Label>Phone</Label>
            <Input value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <Label>Email</Label>
            <Input value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <Label>Capacity</Label>
            <Input type="number" value={form.capacity ?? ""} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
          </div>
          <div>
            <Label>Dress code</Label>
            <Input value={form.dress_code ?? ""} onChange={(e) => setForm({ ...form, dress_code: e.target.value })} />
          </div>
          <div className="owner-vip-block md:col-span-2 rounded-2xl border border-[var(--gold-border)] bg-[#111111] p-4">
            <div className="flex items-start gap-3">
              <Crown className="mt-1 h-5 w-5 shrink-0 text-[var(--gold)]" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="owner-dashboard-eyebrow">VIP EXPERIENCE</p>
                <h3 className="font-[family-name:var(--font-display)] text-lg">VIP availability &amp; pricing</h3>
                <p className="text-sm text-zinc-400">Let guests know if VIP is available and what it starts from.</p>
                <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    checked={form.vip_available}
                    onChange={(e) => setForm({ ...form, vip_available: e.target.checked })}
                    className="mt-1 h-4 w-4 accent-[var(--gold)]"
                  />
                  <span>
                    <strong>VIP currently available</strong>
                    <span className="block text-xs text-zinc-400">Show VIP availability on your public venue profile.</span>
                  </span>
                </label>
                {form.vip_available && (
                  <div className="mt-4 max-w-sm">
                    <Label htmlFor="vip-price">VIP starting price (R)</Label>
                    <Input
                      id="vip-price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.vip_price ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          vip_price: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                      placeholder="e.g. 500"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="owner-music-block md:col-span-2">
            <Label>Music types</Label>
            <p className="mb-2 text-xs text-zinc-400">Choose all the genres your venue plays.</p>
            <div className="flex flex-wrap gap-2">
              {musicGenres.map((genre) => {
                const selected = (form.music_types ?? []).includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setForm({
                        ...form,
                        music_types: selected
                          ? form.music_types.filter((item) => item !== genre)
                          : [...(form.music_types ?? []), genre],
                      })
                    }
                    className={`rounded-full border px-3 py-1.5 text-sm transition ${
                      selected
                        ? "border-[var(--gold)] bg-[var(--gold)] text-[#1a1409]"
                        : "border-[var(--gold-border)] text-zinc-200 hover:bg-white/5"
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="owner-lineup-block md:col-span-2">
            <Label>Artist line-up</Label>
            <p className="mb-2 text-xs text-zinc-400">Add upcoming artists and set times, one per line.</p>
            <Textarea
              value={form.artist_lineup ?? ""}
              onChange={(e) => setForm({ ...form, artist_lineup: e.target.value })}
              placeholder={"DJ name — Friday, 9 PM\nLive act — Saturday, 10 PM"}
              rows={4}
            />
          </div>
          <div>
            <Label>Instagram</Label>
            <Input value={socials.instagram ?? ""} onChange={(e) => setSocials({ ...socials, instagram: e.target.value })} />
          </div>
          <div>
            <Label>Facebook</Label>
            <Input value={socials.facebook ?? ""} onChange={(e) => setSocials({ ...socials, facebook: e.target.value })} />
          </div>
          <div>
            <Label>TikTok</Label>
            <Input value={socials.tiktok ?? ""} onChange={(e) => setSocials({ ...socials, tiktok: e.target.value })} />
          </div>
          <div>
            <Label>Website</Label>
            <Input value={socials.website ?? ""} onChange={(e) => setSocials({ ...socials, website: e.target.value })} />
          </div>
          <div className="owner-hours-block md:col-span-2 grid gap-2 sm:grid-cols-2">
            {WEEKDAYS.map((d) => (
              <div key={d}>
                <Label>{WEEKDAY_LABELS[d]} (e.g. 18:00-02:00 or Closed)</Label>
                <Input value={hours[d] ?? ""} onChange={(e) => setHours({ ...hours, [d]: e.target.value })} />
              </div>
            ))}
          </div>
          {message && <p className="md:col-span-2 text-sm text-[var(--gold)]">{message}</p>}
          <Button className="md:col-span-2" onClick={saveProfile}>
            Save profile
          </Button>
        </div>
      )}

      {tab === "Food" && (
        <div className="owner-dashboard-panel owner-tab-content space-y-4">
          <div className="owner-panel-heading">
            <div className="owner-panel-icon"><Utensils aria-hidden /></div>
            <div>
              <p className="owner-dashboard-eyebrow">THE KITCHEN MENU</p>
              <h2>Food &amp; prices</h2>
              <p>Add your dishes and make the food page memorable.</p>
            </div>
          </div>
          <div className="owner-menu-cover-control owner-menu-cover-food">
            {form.food_cover_image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.food_cover_image_url} alt="Food page cover" />
            )}
            <div>
              <span>Food page cover</span>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && upload("food-cover", e.target.files[0])}
              />
            </div>
          </div>
          <form onSubmit={addFood} className="grid gap-3 sm:grid-cols-4">
            <Input name="name" placeholder="Item" required />
            <Input name="description" placeholder="Description" />
            <Input name="price" type="number" step="0.01" placeholder="Price" required />
            <Button type="submit">Add</Button>
          </form>
          <ul className="divide-y divide-[var(--gold-border)] rounded-2xl border border-[var(--gold-border)]">
            {food.map((item) => (
              <li key={item.id} className="flex items-center justify-between p-3">
                <span>
                  {item.name} · {formatRand(item.price)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await fetch("/api/owner/food", {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: item.id }),
                    });
                    router.refresh();
                  }}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "Gallery" && (
        <div className="owner-dashboard-panel owner-tab-content space-y-4">
          {form.cover_image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={form.cover_image_url} alt="Cover" className="h-40 w-full rounded-xl object-cover" />
          )}
          {message && <p className="text-sm text-[var(--gold)]">{message}</p>}
          <div>
            <Label>Cover image</Label>
            <Input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && upload("cover", e.target.files[0])} />
          </div>
          <div>
            <Label>Gallery photo</Label>
            <Input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && upload("gallery", e.target.files[0])} />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {gallery.map((img) => (
              <div key={img.id} className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.image_url} alt="" className="h-28 w-full rounded-lg object-cover" />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await fetch("/api/owner/gallery", {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: img.id }),
                    });
                    router.refresh();
                  }}
                >
                  Delete
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "Billing" && (
        <div className="owner-dashboard-panel owner-tab-content space-y-4">
          <p>Amount: R200 / month</p>
          <p>Status: {subscription?.status ?? "No subscription yet"}</p>
          <p>Next billing: {subscription?.next_billing_date ?? "—"}</p>
          <PayFastCheckout clubId={club.id} />
          <Button variant="outline" onClick={cancelSub}>
            Cancel at period end
          </Button>
          <h3 className="pt-4 font-[family-name:var(--font-display)] text-xl">Payment history</h3>
          <ul className="divide-y divide-[var(--gold-border)] rounded-2xl border border-[var(--gold-border)]">
            {payments.length === 0 && <li className="p-3 text-zinc-400">No payments yet.</li>}
            {payments.map((p) => (
              <li key={p.id} className="flex justify-between p-3 text-sm">
                <span>{p.payment_date ? new Date(p.payment_date).toLocaleDateString("en-ZA") : "—"}</span>
                <span>
                  {formatRand(p.amount)} · {p.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
