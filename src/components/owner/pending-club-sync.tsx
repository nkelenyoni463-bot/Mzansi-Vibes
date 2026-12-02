"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function PendingClubSync() {
  const router = useRouter();
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const pending = sessionStorage.getItem("ziyawa_pending_club");
    if (!pending) {
      setMissing(true);
      return;
    }
    fetch("/api/owner/club", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: pending,
    })
      .then(async (res) => {
        sessionStorage.removeItem("ziyawa_pending_club");
        if (!res.ok) {
          setMissing(true);
          return;
        }
        router.refresh();
      })
      .catch(() => setMissing(true));
  }, [router]);

  if (missing) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-zinc-300">No venue is attached to this account yet.</p>
        <Link href="/register/owner">
          <Button>List your club</Button>
        </Link>
      </div>
    );
  }

  return <p className="text-center text-zinc-400">Finishing your venue listing…</p>;
}
