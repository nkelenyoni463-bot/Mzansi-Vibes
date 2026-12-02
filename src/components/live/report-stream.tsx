"use client";

import { useState } from "react";

export function ReportStream({ broadcastId }: { broadcastId: string }) {
  const [submitted, setSubmitted] = useState(false);
  if (submitted) return <p role="status">Report submitted.</p>;
  return (
    <details className="live-report">
      <summary>Report this stream</summary>
      <form onSubmit={async (event) => {
        event.preventDefault();
        const fd = new FormData(event.currentTarget);
        const res = await fetch("/api/live/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            broadcastId,
            reason: fd.get("reason"),
            details: fd.get("details"),
          }),
        });
        if (res.ok) setSubmitted(true);
      }}>
        <label>Reason
          <select name="reason" required defaultValue="">
            <option value="" disabled>Select a reason</option>
            <option value="privacy">Privacy</option>
            <option value="copyright">Copyright / music rights</option>
            <option value="harmful">Harmful content</option>
            <option value="inappropriate">Inappropriate content</option>
            <option value="illegal">Illegal activity</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>Details
          <textarea name="details" maxLength={2000} />
        </label>
        <button type="submit">Submit report</button>
      </form>
    </details>
  );
}
