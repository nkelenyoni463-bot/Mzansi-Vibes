"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { LiveBroadcast, Club } from "@/lib/types";

export function LiveStudio({ club }: { club: Club }) {
  const [broadcasts, setBroadcasts] = useState<LiveBroadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [masked, setMasked] = useState(true);
  const [credentials, setCredentials] = useState<{ ingestUrl: string; streamKey: string } | null>(null);
  const router = useRouter();

  async function load() {
    const res = await fetch(`/api/live/broadcasts?status=all`);
    const json = await res.json().catch(() => ({}));
    setBroadcasts(Array.isArray(json.broadcasts) ? json.broadcasts.filter((b: LiveBroadcast) => b.club_id === club.id) : []);
    setLoading(false);
  }
  useEffect(() => { void load(); }, [club.id]);

  async function submitCreate(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const fd = new FormData(formEvent.currentTarget);
    const scheduled = fd.get("scheduledStart") ? String(fd.get("scheduledStart")) : "";
    const res = await fetch("/api/live/broadcasts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clubId: club.id,
        type: fd.get("type"),
        title: fd.get("title"),
        description: fd.get("description"),
        performerName: fd.get("performerName"),
        eventName: fd.get("eventName"),
        posterUrl: fd.get("posterUrl"),
        scheduledStartAt: scheduled ? new Date(scheduled).toISOString() : null,
        scheduledEndAt: fd.get("scheduledEnd") ? new Date(String(fd.get("scheduledEnd"))).toISOString() : null,
        privacyAcknowledged: fd.get("privacy") === "on",
        rightsAcknowledged: fd.get("rights") === "on",
      }),
    });
    const json = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Broadcast created." : json.error || "Could not create broadcast.");
    if (res.ok) {
      setShowCreate(false);
      await load();
      router.refresh();
    }
  }

  async function start(id: string) {
    const res = await fetch(`/api/live/${id}/start`, { method: "POST" });
    const json = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Connection is ready. Start your encoder to go live." : json.error || "Could not prepare broadcast.");
    await load();
  }

  async function fetchCredentials(id: string) {
    const res = await fetch(`/api/live/${id}/credentials`);
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setCredentials(json);
      setMasked(true);
    } else setMessage(json.error || "Could not retrieve connection details.");
  }

  async function end(id: string) {
    if (!confirm("End this broadcast? The stream will become unavailable immediately.")) return;
    const res = await fetch(`/api/live/${id}`, { method: "DELETE" });
    setMessage(res.ok ? "Broadcast ended." : "Could not end broadcast.");
    await load();
  }

  async function cancel(id: string) {
    if (!confirm("Cancel this scheduled broadcast?")) return;
    await end(id);
  }

  const active = broadcasts.find((b) => ["SCHEDULED", "DRAFT", "PREPARING", "READY", "LIVE", "RECONNECTING"].includes(b.status));
  return (
    <div className="live-studio">
      <div className="live-studio-heading">
        <div>
          <p className="owner-dashboard-eyebrow">ZIYAWA LIVE</p>
          <h2>Live Studio</h2>
          <p>Selected venue: {club.company_name}</p>
        </div>
        <button type="button" className="live-studio-primary" onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? "Close" : "Start Live / Schedule"}
        </button>
      </div>
      {message && <p className="live-studio-message" role="status">{message}</p>}
      {showCreate && (
        <form className="live-studio-form" onSubmit={submitCreate}>
          <label>Broadcast type
            <select name="type" required>
              <option value="VENUE_CAMERA">Venue Camera</option>
              <option value="DJ_PERFORMANCE">DJ / Performance</option>
            </select>
          </label>
          <label>Title<input name="title" required minLength={3} maxLength={120} /></label>
          <label>Description<textarea name="description" maxLength={2000} /></label>
          <label>Performer / DJ name<input name="performerName" maxLength={120} /></label>
          <label>Event name<input name="eventName" maxLength={120} /></label>
          <label>Poster URL<input name="posterUrl" type="url" /></label>
          <label>Scheduled start (optional)<input name="scheduledStart" type="datetime-local" /></label>
          <label>Scheduled end<input name="scheduledEnd" type="datetime-local" /></label>
          <label className="live-studio-check"><input name="privacy" type="checkbox" required /> I have authority to broadcast, placed cameras safely, and understand the privacy notice.</label>
          <label className="live-studio-check"><input name="rights" type="checkbox" required /> I confirm required music, performance and transmission rights are in place.</label>
          <button type="submit">Create broadcast</button>
        </form>
      )}
      {active ? (
        <section className="live-studio-current">
          <p className="live-studio-status">{active.status}</p>
          <h3>{active.title}</h3>
          {active.status === "LIVE" && <p>Live · Started {active.started_at ? new Date(active.started_at).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" }) : ""}</p>}
          {["DRAFT", "SCHEDULED", "PREPARING", "READY"].includes(active.status) && (
            <button type="button" onClick={() => void start(active.id)}>Prepare connection</button>
          )}
          {["PREPARING", "READY", "LIVE", "RECONNECTING"].includes(active.status) && (
            <>
              <button type="button" onClick={() => void fetchCredentials(active.id)}>Show connection details</button>
              <button type="button" onClick={() => void end(active.id)}>End broadcast</button>
            </>
          )}
          {credentials && (
            <div className="live-credentials">
              <p><strong>Ingest server</strong><br /><code>{credentials.ingestUrl}</code></p>
              <p><strong>Stream key</strong><br />
                <code>{masked ? "••••••••••••••••" : credentials.streamKey}</code>
                <button type="button" onClick={() => setMasked((v) => !v)}>{masked ? "Reveal key" : "Mask key"}</button>
              </p>
              <p>Open a supported camera or encoder app, enter the ingest server and stream key, then start sending. ZIYAWA shows LIVE only after the provider confirms a real connection.</p>
            </div>
          )}
        </section>
      ) : (
        <section className="live-studio-empty"><p>No active or preparing broadcast.</p></section>
      )}
      <section className="live-studio-history">
        <h3>Recent &amp; upcoming</h3>
        {loading ? <p>Loading…</p> : broadcasts.length === 0 ? <p>No broadcasts yet.</p> : (
          <ul>{broadcasts.map((b) => (
            <li key={b.id}>
              <span>{b.status}</span><strong>{b.title}</strong>
              {b.status === "SCHEDULED" && <button type="button" onClick={() => void cancel(b.id)}>Cancel schedule</button>}
            </li>
          ))}</ul>
        )}
      </section>
    </div>
  );
}
