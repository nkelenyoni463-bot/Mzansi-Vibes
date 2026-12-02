"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function PayFastCheckout({ clubId }: { clubId: string }) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    setError("");
    const res = await fetch("/api/payfast/initiate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clubId }),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json.error || "Could not start PayFast");
      return;
    }
    const form = document.createElement("form");
    form.method = "POST";
    form.action = json.action;
    Object.entries(json.data as Record<string, string>).forEach(([k, v]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = k;
      input.value = v;
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-400">{error}</p>}
      <Button onClick={start} disabled={loading}>
        {loading ? "Redirecting…" : "Pay R200 / month with PayFast"}
      </Button>
    </div>
  );
}
