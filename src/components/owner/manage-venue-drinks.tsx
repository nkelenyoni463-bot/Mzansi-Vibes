"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, Wine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DRINK_CATEGORIES, isValidDrinkPrice } from "@/lib/drinks";
import { formatRand } from "@/lib/utils";
import type { DrinkCategory, VenueDrink } from "@/lib/types";

const blank = {
  brand: "",
  name: "",
  category: "Beer" as DrinkCategory,
  package_size: "Bottle",
  volume_ml: "",
  description: "",
  image_url: "",
  price: "",
  availability: true,
};

export function ManageVenueDrinks({ initialDrinks }: { initialDrinks: VenueDrink[] }) {
  const router = useRouter();
  const [drinks, setDrinks] = useState(initialDrinks);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setDrinks(initialDrinks), [initialDrinks]);

  function edit(drink: VenueDrink) {
    setEditingId(drink.id);
    setImageFile(null);
    setForm({
      brand: drink.brand,
      name: drink.name,
      category: drink.category,
      package_size: drink.package_size,
      volume_ml: drink.volume_ml?.toString() ?? "",
      description: drink.description ?? "",
      image_url: drink.image_url ?? "",
      price: Number(drink.price).toFixed(2),
      availability: drink.availability,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const price = Number(form.price);
    const volume = form.volume_ml ? Number(form.volume_ml) : null;
    if (!isValidDrinkPrice(price) || (volume !== null && (!Number.isInteger(volume) || volume < 1 || volume > 20000))) {
      setMessage("Enter a positive price and a valid package volume.");
      return;
    }

    setBusy(true);
    try {
      let imageUrl = form.image_url || null;
      if (imageFile) {
        const upload = new FormData();
        upload.set("file", imageFile);
        const imageResponse = await fetch("/api/owner/drinks/image", { method: "POST", body: upload });
        const imageResult = await imageResponse.json();
        if (!imageResponse.ok) throw new Error(imageResult.error || "Image upload failed.");
        imageUrl = imageResult.url;
      }

      const response = await fetch("/api/owner/drinks", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          ...form,
          volume_ml: volume,
          image_url: imageUrl,
          price,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save drink.");
      setMessage(editingId ? "Drink updated." : "Drink added to your menu.");
      setForm(blank);
      setEditingId(null);
      setImageFile(null);
      router.refresh();
      if (editingId) {
        setDrinks((current) => current.map((drink) => drink.id === editingId
          ? { ...drink, ...form, volume_ml: volume, image_url: imageUrl, price, updated_at: new Date().toISOString() }
          : drink));
      }
    } catch (saveError) {
      setMessage(saveError instanceof Error ? saveError.message : "Could not save drink.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(drink: VenueDrink) {
    if (!confirm(`Remove ${drink.brand} ${drink.name} from your drinks menu?`)) return;
    const response = await fetch("/api/owner/drinks", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: drink.id }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error || "Could not remove drink.");
      return;
    }
    setDrinks((current) => current.filter((item) => item.id !== drink.id));
    setMessage("Drink removed.");
    router.refresh();
  }

  async function toggleAvailability(drink: VenueDrink) {
    const response = await fetch("/api/owner/drinks", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: drink.id,
        brand: drink.brand,
        name: drink.name,
        category: drink.category,
        package_size: drink.package_size,
        volume_ml: drink.volume_ml,
        description: drink.description,
        image_url: drink.image_url,
        price: Number(drink.price),
        availability: !drink.availability,
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error || "Could not update availability.");
      return;
    }
    setDrinks((current) => current.map((item) => item.id === drink.id
      ? { ...item, availability: !item.availability }
      : item));
  }

  return (
    <div className="space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-[var(--gold)] hover:underline">
        <ArrowLeft aria-hidden className="h-4 w-4" /> Owner dashboard
      </Link>
      <header className="rounded-3xl border border-[var(--gold-border)] bg-[radial-gradient(ellipse_at_85%_15%,rgba(239,189,76,0.16),transparent_35%),linear-gradient(135deg,#17130c,#050505)] p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--gold)]">VENUE DRINKS MENU</p>
        <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Manage your drinks</h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-300">Add products and package sizes, set your own prices, and keep guests up to date on availability.</p>
      </header>

      <form onSubmit={save} className="grid gap-4 rounded-2xl border border-[var(--gold-border)] bg-[#111] p-4 sm:grid-cols-2 sm:p-6">
        <h2 className="text-xl font-semibold text-white sm:col-span-2">{editingId ? "Edit drink" : "Add a drink"}</h2>
        <Input value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} placeholder="Brand (optional)" maxLength={100} />
        <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Drink name" maxLength={120} required />
        <label className="grid gap-1 text-sm text-zinc-300">
          Category
          <select className="h-11 rounded-xl border border-[var(--gold-border)] bg-[#111] px-3 text-white" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as DrinkCategory })}>
            {DRINK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <Input value={form.package_size} onChange={(event) => setForm({ ...form, package_size: event.target.value })} placeholder="Package type (bottle, can...)" maxLength={80} required />
        <Input value={form.volume_ml} onChange={(event) => setForm({ ...form, volume_ml: event.target.value })} type="number" min="1" max="20000" step="1" placeholder="Volume in ml (optional)" />
        <Input value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} type="number" min="0.01" max="1000000" step="0.01" placeholder="Venue price (ZAR)" required />
        <Textarea className="sm:col-span-2" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Description (optional)" maxLength={500} />
        <label className="grid gap-1 text-sm text-zinc-300 sm:col-span-2">
          Product image (JPG, PNG or WebP, up to 5 MB)
          <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImageFile(event.target.files?.[0] ?? null)} />
          {form.image_url && !imageFile && <span className="text-xs text-zinc-400">Current image will be kept unless replaced.</span>}
        </label>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" checked={form.availability} onChange={(event) => setForm({ ...form, availability: event.target.checked })} />
          Available to guests
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Add drink"}</Button>
          {editingId && <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(blank); setImageFile(null); }}>Cancel</Button>}
        </div>
        {message && <p role="status" className="text-sm text-[var(--gold)] sm:col-span-2">{message}</p>}
      </form>

      <section>
        <h2 className="mb-3 text-xl font-semibold text-white">Your menu <span className="text-sm font-normal text-zinc-400">({drinks.length})</span></h2>
        {drinks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center">
            <ImagePlus aria-hidden className="mx-auto h-8 w-8 text-[var(--gold)]" />
            <p className="mt-2 font-semibold text-white">Your drinks menu is empty</p>
            <p className="mt-1 text-sm text-zinc-400">Add your first drink using the form above.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {drinks.map((drink) => (
              <article key={drink.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-3">
                {drink.image_url ? <Image src={drink.image_url} alt="" width={56} height={56} unoptimized className="h-14 w-14 rounded-lg object-cover" /> : <span className="grid h-14 w-14 place-items-center rounded-lg bg-white/5 text-[var(--gold)]"><Wine aria-hidden /></span>}
                <div className="min-w-[10rem] flex-1">
                  <strong className="block text-sm text-white">{[drink.brand, drink.name].filter(Boolean).join(" ")}</strong>
                  <span className="text-xs text-zinc-400">{drink.category} · {drink.package_size}{drink.volume_ml ? ` · ${drink.volume_ml} ml` : ""}</span>
                  <span className={`mt-1 block text-xs ${drink.availability ? "text-emerald-300" : "text-zinc-500"}`}>{drink.availability ? "Available" : "Unavailable"}</span>
                </div>
                <strong className="text-sm text-[var(--gold)]">{formatRand(Number(drink.price))}</strong>
                <Button type="button" size="sm" variant="outline" onClick={() => void toggleAvailability(drink)}>{drink.availability ? "Mark unavailable" : "Mark available"}</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => edit(drink)}>Edit</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => void remove(drink)}>Remove</Button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
