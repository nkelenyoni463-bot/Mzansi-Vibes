"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowLeftRight, Bus, CarFront, Footprints, MapPin, Navigation } from "lucide-react";
import { venueQuery } from "./venue-map";

type Props = {
  name: string;
  address: string;
  city: string;
  province: string;
};

const travelModes = [
  { value: "d", label: "Driving", icon: CarFront },
  { value: "w", label: "Walking", icon: Footprints },
  { value: "r", label: "Public transport", icon: Bus },
] as const;

export function VenueDirectionsMap({ name, address, city, province }: Props) {
  const mapPanelRef = useRef<HTMLElement>(null);
  const [origin, setOrigin] = useState("");
  const [submittedOrigin, setSubmittedOrigin] = useState("My Location");
  const [routeOrigin, setRouteOrigin] = useState<string | null>(null);
  const [mode, setMode] = useState<(typeof travelModes)[number]["value"]>("d");
  const [locationError, setLocationError] = useState("");
  const destination = venueQuery({ address, city, province });
  const selectedMode = travelModes.find((item) => item.value === mode)!;
  const mapUrl = routeOrigin
    ? `https://maps.google.com/maps?saddr=${encodeURIComponent(routeOrigin)}&daddr=${encodeURIComponent(destination)}&dirflg=${mode}&output=embed`
    : `https://maps.google.com/maps?q=${encodeURIComponent(destination)}&z=15&output=embed`;

  function showRoute(nextOrigin: string, label = nextOrigin) {
    setRouteOrigin(nextOrigin);
    setSubmittedOrigin(label);
    setLocationError("");
    mapPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function submitOrigin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextOrigin = origin.trim();
    if (nextOrigin) {
      showRoute(nextOrigin);
    } else {
      setSubmittedOrigin("My Location");
      setRouteOrigin(null);
    }
  }

  function startNavigation() {
    const typedOrigin = origin.trim();
    if (typedOrigin) {
      showRoute(typedOrigin);
      return;
    }

    if (!navigator.geolocation) {
      setLocationError("Enter your starting location above to show a route.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        showRoute(`${coords.latitude},${coords.longitude}`, "Current position");
      },
      () => setLocationError("Couldn't get your location. Enter a starting location above to show a route."),
    );
  }

  return (
    <div className="directions-layout">
      <section ref={mapPanelRef} className="directions-map-panel" aria-label="Venue map">
        <div className="directions-map-inputs">
          <form onSubmit={submitOrigin}>
            <MapPin aria-hidden="true" />
            <input
              aria-label="Starting location"
              onChange={(event) => setOrigin(event.target.value)}
              placeholder="Your Location"
              value={origin}
            />
            <button type="submit" className="directions-swap" aria-label="Update starting location">
              <ArrowLeftRight aria-hidden="true" />
            </button>
          </form>
          <div className="directions-destination">
            <MapPin aria-hidden="true" />
            <span>{name}, {city}</span>
          </div>
        </div>
        <iframe
          title={`Map showing ${name}`}
          src={mapUrl}
          className="directions-map-frame"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </section>

      <aside className="directions-options" aria-label="Directions options">
        <div className="directions-mode-tabs" role="group" aria-label="Travel mode">
          {travelModes.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              className={mode === value ? "is-selected" : ""}
              onClick={() => setMode(value)}
            >
              <Icon aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div className="directions-stops">
          <div><span className="directions-stop-dot origin" /><div><strong>Your Location</strong><small>{submittedOrigin === "My Location" ? "Current position" : submittedOrigin}</small></div></div>
          <div><span className="directions-stop-dot destination" /><div><strong>{name}</strong><small>{address}, {city}, {province}</small></div></div>
        </div>

        <div className="directions-route-card">
          <div className="directions-route-icon"><selectedMode.icon aria-hidden="true" /></div>
          <div>
            <strong>{selectedMode.label} route</strong>
            <p>Show your selected route on the map.</p>
          </div>
          <button type="button" onClick={startNavigation}>
            <Navigation aria-hidden="true" /> Start Navigation
          </button>
        </div>

        {locationError && <p className="directions-note" role="status">{locationError}</p>}
        <p className="directions-note">
          Start Navigation displays the route on this map. Enter a starting location or allow location access.
        </p>
      </aside>
    </div>
  );
}
