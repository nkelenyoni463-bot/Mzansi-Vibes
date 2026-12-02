"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";

export function ClubRating({
  clubId,
  signedIn,
  initialRating,
  averageRating,
  ratingCount,
}: {
  clubId: string;
  signedIn: boolean;
  initialRating: number;
  averageRating: number | null;
  ratingCount: number;
}) {
  const [rating, setRating] = useState(initialRating);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const router = useRouter();

  async function saveRating() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/clubs/${clubId}/rating`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save your rating.");
      setMessage("Thanks for sharing your rating.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your rating.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="club-rating">
      <div className="club-profile-section-heading">
        <h2><Star aria-hidden /> Rate this lounge</h2>
        <div className="club-rating-summary" aria-label={`${ratingCount} ratings`}>
          <Star aria-hidden />
          <strong>{averageRating === null ? "New" : averageRating.toFixed(1)}</strong>
          <span>{ratingCount} {ratingCount === 1 ? "rating" : "ratings"}</span>
        </div>
      </div>
      {signedIn ? (
        <div className="club-rating-form">
          <p>{initialRating ? "Update your rating" : "How was your experience?"}</p>
          <div className="club-rating-stars" role="group" aria-label="Choose a rating from one to five stars">
            {[1, 2, 3, 4, 5].map((score) => (
              <button
                key={score}
                type="button"
                aria-label={`${score} ${score === 1 ? "star" : "stars"}`}
                aria-pressed={rating === score}
                onMouseEnter={() => setHoveredRating(score)}
                onMouseLeave={() => setHoveredRating(0)}
                onFocus={() => setHoveredRating(score)}
                onBlur={() => setHoveredRating(0)}
                onClick={() => setRating(score)}
                className="club-rating-star"
              >
                <Star aria-hidden className={(hoveredRating || rating) >= score ? "is-filled" : ""} />
              </button>
            ))}
          </div>
          <button type="button" className="club-rating-submit" disabled={!rating || saving} onClick={saveRating}>
            {saving ? "Saving…" : initialRating ? "Update rating" : "Submit rating"}
          </button>
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="club-rating-message" role="status">{message}</p>}
        </div>
      ) : (
        <p className="club-rating-signin">
          <Link href={`/login?next=/clubs/${clubId}`}>Sign in</Link> to share your rating.
        </p>
      )}
    </div>
  );
}
