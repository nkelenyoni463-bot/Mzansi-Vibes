"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Radio, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { LiveBroadcast, LiveBroadcastStatus } from "@/lib/types";

type Credentials = { broadcastId: string; ingestUrl: string; streamKey: string };

export function LiveManager() {
  const [broadcasts, setBroadcasts] = useState<LiveBroadcast[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<Credentials | null>(null);

  const loadBroadcasts = useCallback(async () => {
    try {
      const response = await fetch("/api/owner/live");
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(json?.error || "Could not load your live broadcasts.");
        return;
      }
      if (!json || !Array.isArray(json.broadcasts)) {
        setMessage("The live broadcasts response was invalid.");
        return;
      }
      setBroadcasts(json.broadcasts as LiveBroadcast[]);
    } catch (error) {
      console.error("Could not load live broadcasts", error);
      setMessage("Could not load live broadcasts. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBroadcasts();
  }, [loadBroadcasts]);

  async function createBroadcast(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const scheduledStart = String(values.get("scheduled_start_at") ?? "");
    const scheduledEnd = String(values.get("scheduled_end_at") ?? "");
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/owner/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: values.get("type"),
          title: values.get("title"),
          description: values.get("description"),
          performer_name: values.get("performer_name"),
          event_name: values.get("event_name"),
          scheduled_start_at: scheduledStart ? new Date(scheduledStart).toISOString() : null,
          scheduled_end_at: scheduledEnd ? new Date(scheduledEnd).toISOString() : null,
          rights_acknowledged: values.get("rights_acknowledged") === "on",
          privacy_acknowledged: values.get("privacy_acknowledged") === "on",
        }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(json?.error || "Could not create the live broadcast.");
        return;
      }
      form.reset();
      setCredentials(null);
      setMessage("Broadcast created. Configure your encoder with the stream credentials below.");
      await loadBroadcasts();
      if (typeof json?.broadcast?.id === "string") {
        await loadCredentials(json.broadcast.id);
      }
    } catch (error) {
      console.error("Could not create live broadcast", error);
      setMessage(error instanceof RangeError ? "Enter a valid scheduled time." : "Could not create the live broadcast.");
    } finally {
      setSaving(false);
    }
  }

  async function loadCredentials(broadcastId: string) {
    setBusyId(broadcastId);
    setMessage("");
    try {
      const response = await fetch(`/api/live/${encodeURIComponent(broadcastId)}/credentials`);
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(json?.error || "Could not load stream credentials.");
        return;
      }
      if (typeof json?.ingestUrl !== "string" || typeof json?.streamKey !== "string") {
        setMessage("The stream credentials response was invalid.");
        return;
      }
      setCredentials({ broadcastId, ingestUrl: json.ingestUrl, streamKey: json.streamKey });
    } catch (error) {
      console.error("Could not load stream credentials", error);
      setMessage("Could not load stream credentials. Check your connection and try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function updateStatus(id: string, status: Extract<LiveBroadcastStatus, "LIVE" | "ENDED">) {
    setBusyId(id);
    setMessage("");
    try {
      const response = await fetch("/api/owner/live", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(json?.error || "Could not update the broadcast.");
        return;
      }
      setCredentials(null);
      setMessage(status === "LIVE" ? "Your broadcast is now listed as live." : "Broadcast ended.");
      await loadBroadcasts();
    } catch (error) {
      console.error("Could not update live broadcast", error);
      setMessage("Could not update the broadcast. Check your connection and try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteBroadcast(broadcast: LiveBroadcast) {
    if (!confirm(`Cancel and remove "${broadcast.title}"?`)) return;
    setBusyId(broadcast.id);
    setMessage("");
    try {
      const response = await fetch("/api/owner/live", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: broadcast.id }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setMessage(json?.error || "Could not remove the broadcast.");
        return;
      }
      if (credentials?.broadcastId === broadcast.id) setCredentials(null);
      setMessage("Broadcast removed.");
      await loadBroadcasts();
    } catch (error) {
      console.error("Could not remove live broadcast", error);
      setMessage("Could not remove the broadcast. Check your connection and try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="owner-dashboard-panel owner-tab-content space-y-6">
      <div className="owner-panel-heading">
        <div className="owner-panel-icon"><Radio aria-hidden /></div>
        <div>
          <p className="owner-dashboard-eyebrow">LIVE FROM YOUR VENUE</p>
          <h1>Live broadcasts</h1>
          <p>Create a stream, connect your encoder, and share it with guests.</p>
        </div>
      </div>

      <form onSubmit={createBroadcast} className="grid gap-4 rounded-2xl border border-[var(--gold-border)] bg-[#111111] p-4 md:grid-cols-2">
        <div>
          <Label htmlFor="live-type">Broadcast type</Label>
          <select
            id="live-type"
            name="type"
            required
            className="h-11 w-full rounded-xl border border-[var(--gold-border)] bg-[#111111] px-3 text-zinc-100"
            defaultValue="VENUE_CAMERA"
          >
            <option value="VENUE_CAMERA">Venue camera</option>
            <option value="DJ_PERFORMANCE">DJ performance</option>
          </select>
        </div>
        <div>
          <Label htmlFor="live-title">Broadcast title</Label>
          <Input id="live-title" name="title" minLength={3} maxLength={120} required placeholder="e.g. Friday night at ZIYAWA" />
        </div>
        <div>
          <Label htmlFor="live-performer">Performer (optional)</Label>
          <Input id="live-performer" name="performer_name" maxLength={120} />
        </div>
        <div>
          <Label htmlFor="live-event">Event (optional)</Label>
          <Input id="live-event" name="event_name" maxLength={120} />
        </div>
        <div>
          <Label htmlFor="live-start">Schedule start (optional)</Label>
          <Input id="live-start" name="scheduled_start_at" type="datetime-local" />
        </div>
        <div>
          <Label htmlFor="live-end">Schedule end (optional)</Label>
          <Input id="live-end" name="scheduled_end_at" type="datetime-local" />
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="live-description">Description (optional)</Label>
          <Textarea id="live-description" name="description" maxLength={2000} rows={3} />
        </div>
        <label className="flex items-start gap-2 text-sm text-zinc-300 md:col-span-2">
          <input name="rights_acknowledged" type="checkbox" required className="mt-1 accent-[var(--gold)]" />
          I have the rights and venue permission needed to stream this content.
        </label>
        <label className="flex items-start gap-2 text-sm text-zinc-300 md:col-span-2">
          <input name="privacy_acknowledged" type="checkbox" required className="mt-1 accent-[var(--gold)]" />
          I will respect the privacy of guests and anyone who appears on camera.
        </label>
        <p className="text-xs text-zinc-400 md:col-span-2">
          Live broadcasts are public. Stream keys are private—only enter them in your encoder and never share them publicly.
        </p>
        <Button type="submit" className="md:col-span-2" disabled={saving}>
          {saving ? "Creating broadcast…" : "Create live broadcast"}
        </Button>
      </form>

      {message && <p role="status" className="text-sm text-[var(--gold)]">{message}</p>}

      <div className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl">Your broadcasts</h2>
        {loading ? (
          <p className="text-sm text-zinc-400">Loading broadcasts…</p>
        ) : broadcasts.length === 0 ? (
          <div className="owner-empty-state">
            <Radio aria-hidden />
            <p>No broadcasts yet.</p>
            <span>Create a broadcast above to get a private RTMPS stream key.</span>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--gold-border)] rounded-2xl border border-[var(--gold-border)]">
            {broadcasts.map((broadcast) => {
              const isLive = broadcast.status === "LIVE" || broadcast.status === "RECONNECTING";
              const isStartable = ["PREPARING", "READY", "SCHEDULED"].includes(broadcast.status);
              return (
                <li key={broadcast.id} className="space-y-3 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--gold)]">
                        {broadcast.status.replace(/_/g, " ")} · {broadcast.type === "DJ_PERFORMANCE" ? "DJ performance" : "Venue camera"}
                      </p>
                      <h3 className="font-semibold text-white">{broadcast.title}</h3>
                      {broadcast.scheduled_start_at && (
                        <p className="text-sm text-zinc-400">
                          {new Date(broadcast.scheduled_start_at).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" })}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/live/${broadcast.id}`} className="inline-flex items-center gap-1 text-sm text-[var(--gold)] underline">
                        Preview <ExternalLink aria-hidden className="h-3.5 w-3.5" />
                      </Link>
                      {isLive ? (
                        <Button type="button" size="sm" variant="outline" disabled={busyId === broadcast.id} onClick={() => void updateStatus(broadcast.id, "ENDED")}>
                          {busyId === broadcast.id ? "Ending…" : "End broadcast"}
                        </Button>
                      ) : isStartable ? (
                        <>
                          <Button type="button" size="sm" variant="outline" disabled={busyId === broadcast.id} onClick={() => void loadCredentials(broadcast.id)}>
                            {busyId === broadcast.id ? "Loading…" : "Show encoder settings"}
                          </Button>
                          <Button type="button" size="sm" disabled={busyId === broadcast.id} onClick={() => void updateStatus(broadcast.id, "LIVE")}>
                            Go live
                          </Button>
                          <Button type="button" size="sm" variant="ghost" disabled={busyId === broadcast.id} aria-label={`Cancel ${broadcast.title}`} onClick={() => void deleteBroadcast(broadcast)}>
                            <Trash2 aria-hidden className="h-4 w-4" />
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>
                  {credentials?.broadcastId === broadcast.id && (
                    <div className="grid gap-3 rounded-xl border border-[var(--gold-border)] bg-black/40 p-3 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-zinc-400">RTMPS server / ingest URL</p>
                        <code className="mt-1 block break-all text-sm text-zinc-100">{credentials.ingestUrl}</code>
                      </div>
                      <div>
                        <p className="text-xs text-zinc-400">Stream key</p>
                        <code className="mt-1 block break-all text-sm text-zinc-100">{credentials.streamKey}</code>
                      </div>
                      <p className="text-xs text-amber-200 sm:col-span-2">
                        Add these values to OBS or another encoder. Start streaming there, then select “Go live” here.
                      </p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
