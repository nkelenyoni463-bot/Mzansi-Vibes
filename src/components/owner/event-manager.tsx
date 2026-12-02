"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Clock3, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatEventDate, getSouthAfricanDate } from "@/lib/events";
import type { ClubEvent } from "@/lib/types";

export function EventManager() {
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [pastEventCount, setPastEventCount] = useState(0);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const today = getSouthAfricanDate();
  const pastLimitReached = pastEventCount >= 3;

  const loadEvents = useCallback(async () => {
    try {
      const response = await fetch("/api/owner/events");
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(json?.error || "Could not load your events.");
        return;
      }
      if (!json || !Array.isArray(json.events) || typeof json.pastEventCount !== "number") {
        setMessage("The events response was invalid.");
        return;
      }
      setEvents(json.events as ClubEvent[]);
      setPastEventCount(json.pastEventCount);
    } catch (error) {
      console.error("Could not load owner events", error);
      setMessage("Could not load your events. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  async function createEvent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/owner/events", { method: "POST", body: new FormData(form) });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(json?.error || "Could not create event.");
        return;
      }
      form.reset();
      setMessage("Event posted.");
      await loadEvents();
    } catch (error) {
      console.error("Could not create event", error);
      setMessage("Could not create the event. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(id: string) {
    if (!confirm("Remove this event? This cannot be undone.")) return;
    setDeletingId(id);
    setMessage("");
    try {
      const response = await fetch("/api/owner/events", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(json?.error || "Could not remove event.");
        return;
      }
      setMessage("Event removed.");
      await loadEvents();
    } catch (error) {
      console.error("Could not remove event", error);
      setMessage("Could not remove the event. Check your connection and try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="owner-dashboard-panel owner-tab-content space-y-6">
      <div className="owner-panel-heading">
        <div className="owner-panel-icon"><CalendarDays aria-hidden /></div>
        <div>
          <p className="owner-dashboard-eyebrow">WHAT&apos;S ON</p>
          <h2>Create an event</h2>
          <p>Share your event with people looking for something to do.</p>
        </div>
      </div>

      <form onSubmit={createEvent} className="grid gap-4 rounded-2xl border border-[var(--gold-border)] bg-[#111111] p-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <Label htmlFor="event-title">Event title</Label>
          <Input id="event-title" name="title" minLength={3} maxLength={120} required placeholder="e.g. Friday Night Live" />
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="event-description">Description</Label>
          <Textarea id="event-description" name="description" maxLength={2000} rows={3} placeholder="Tell guests what to expect" />
        </div>
        <div>
          <Label htmlFor="event-date">Date</Label>
          <Input
            id="event-date"
            name="eventDate"
            type="date"
            required
            min={pastLimitReached ? today : undefined}
          />
        </div>
        <div>
          <Label htmlFor="event-time">Start time (optional)</Label>
          <Input id="event-time" name="eventTime" type="time" />
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="event-poster">Event poster (JPEG, PNG, or WebP; up to 8 MB)</Label>
          <Input id="event-poster" name="poster" type="file" accept="image/jpeg,image/png,image/webp" />
        </div>
        <p className="md:col-span-2 text-xs text-zinc-400">
          Past events are limited to 3 per venue. {pastEventCount} past event{pastEventCount === 1 ? "" : "s"} currently count toward the limit.
        </p>
        <Button type="submit" className="md:col-span-2" disabled={saving}>
          {saving ? "Posting event…" : "Post event"}
        </Button>
      </form>

      {message && <p className="text-sm text-[var(--gold)]" role="status">{message}</p>}

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-[family-name:var(--font-display)] text-xl">Your events</h3>
          {pastLimitReached && <span className="text-xs text-zinc-400">Past event limit reached</span>}
        </div>
        {loading ? (
          <p className="text-sm text-zinc-400">Loading events…</p>
        ) : events.length === 0 ? (
          <div className="owner-empty-state">
            <CalendarDays aria-hidden />
            <p>No events posted yet.</p>
            <span>Your events will appear here and on the public Events page.</span>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--gold-border)] rounded-2xl border border-[var(--gold-border)]">
            {events.map((event) => (
              <li key={event.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                {event.poster_url && (
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl sm:w-36">
                    <Image
                      src={event.poster_url}
                      alt={`${event.title} poster`}
                      fill
                      unoptimized
                      sizes="144px"
                      className="object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--gold)]">
                    {event.event_date < today ? "Past" : event.event_date === today ? "Today" : "Upcoming"}
                  </p>
                  <h4 className="font-semibold text-zinc-100">{event.title}</h4>
                  <p className="text-sm text-zinc-400">
                    {formatEventDate(event.event_date)}
                    {event.event_time && <> · <Clock3 className="inline h-3.5 w-3.5" aria-hidden /> {event.event_time.slice(0, 5)}</>}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove ${event.title}`}
                  disabled={deletingId === event.id}
                  onClick={() => void deleteEvent(event.id)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
