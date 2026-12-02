import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Clock3, MapPin, Sparkles, Ticket } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatEventDate, getSouthAfricanDate } from "@/lib/events";
import type { PublicClubEvent } from "@/lib/types";

type EventFilter = "today" | "upcoming" | "past";

const filters: { value: EventFilter; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
];

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const params = await searchParams;
  const filter = filters.find((item) => item.value === params.filter)?.value ?? "today";
  const today = getSouthAfricanDate();
  const supabase = await createClient();
  let query = supabase.from("public_events").select("*");

  if (filter === "today") {
    query = query.eq("event_date", today).order("event_time", { ascending: true, nullsFirst: false });
  } else if (filter === "upcoming") {
    query = query.gt("event_date", today).order("event_date", { ascending: true });
    query = query.order("event_time", { ascending: true, nullsFirst: false });
  } else {
    query = query.lt("event_date", today).order("event_date", { ascending: false });
    query = query.order("event_time", { ascending: false, nullsFirst: false });
  }

  const { data, error } = await query;
  if (error) {
    console.error("Could not load public events", error);
    throw new Error("Could not load events");
  }

  const events = (data ?? []) as PublicClubEvent[];
  const emptyMessages: Record<EventFilter, string> = {
    today: "No events scheduled for today. Check back soon.",
    upcoming: "No upcoming events listed yet.",
    past: "No past events to show yet.",
  };

  return (
    <div className="events-page">
      <section className="events-hero">
        <div className="events-hero-content">
          <p className="events-eyebrow"><Sparkles aria-hidden /> ZIYAWA EVENTS</p>
          <h1>Make a night<br />of it.</h1>
          <p>Find what’s happening at venues around you, today and beyond.</p>
        </div>
        <div className="events-hero-orbit" aria-hidden="true">
          <span>DISCOVER</span>
          <CalendarDays />
          <span>CONNECT</span>
        </div>
      </section>

      <div className="events-toolbar">
        <nav className="events-filters" aria-label="Filter events">
          {filters.map((item) => (
            <Link
              key={item.value}
              href={`/events?filter=${item.value}`}
              aria-current={filter === item.value ? "page" : undefined}
              className={filter === item.value ? "events-filter is-active" : "events-filter"}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        {events.length > 0 && (
          <p className="events-result-count">
            {events.length} {events.length === 1 ? "event" : "events"}
          </p>
        )}
      </div>
      {filter === "past" && <p className="events-limit-note">Showing up to 3 past events per venue.</p>}

      {events.length === 0 ? (
        <section className="events-empty">
          <div className="events-empty-mark" aria-hidden="true">
            <span />
            <CalendarDays />
            <span />
          </div>
          <p className="events-empty-kicker">
            {filters.find((item) => item.value === filter)?.label} calendar
          </p>
          <h2>Nothing on the board. <em>Yet.</em></h2>
          <p>{emptyMessages[filter]}</p>
          <Link href="/clubs" className="events-empty-link">
            Explore venues <ArrowUpRight aria-hidden />
          </Link>
        </section>
      ) : (
        <section className="events-grid" aria-label={`${filter} events`}>
          {events.map((event) => (
            <article key={event.id} className="event-card">
              <div className="event-card-poster">
                {event.poster_url ? (
                  <Image
                    src={event.poster_url}
                    alt={`${event.title} poster`}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  />
                ) : (
                  <div className="event-card-poster-fallback"><CalendarDays aria-hidden /></div>
                )}
                <span className="event-card-date">{formatEventDate(event.event_date)}</span>
              </div>
              <div className="event-card-content">
                <p className="event-card-kicker">{filter === "today" ? "TODAY" : filter.toUpperCase()}</p>
                <h2>{event.title}</h2>
                <Link href={`/clubs/${event.club_id}`} className="event-card-venue">
                  <MapPin aria-hidden />
                  {event.venue_name} · {event.venue_city}
                </Link>
                {event.event_time && (
                  <p className="event-card-time"><Clock3 aria-hidden /> {event.event_time.slice(0, 5)}</p>
                )}
                {event.description && <p className="event-card-description">{event.description}</p>}
                <Link href={`/clubs/${event.club_id}`} className="event-card-link">
                  <Ticket aria-hidden /> View venue
                </Link>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
