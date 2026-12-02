"use client";

import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";

export function FavoriteButton({
  clubId,
  initial,
  signedIn,
  showLabel = false,
}: {
  clubId: string;
  initial: boolean;
  signedIn: boolean;
  showLabel?: boolean;
}) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!signedIn) {
      router.push(`/login?next=/clubs/${clubId}`);
      return;
    }
    start(async () => {
      const method = on ? "DELETE" : "POST";
      const res = await fetch(`/api/clubs/${clubId}/favorite`, { method });
      if (res.ok) {
        setOn(!on);
        router.refresh();
      }
    });
  }

  return (
    <button
      type="button"
      aria-label={on ? "Remove from favorites" : "Add to favorites"}
      onClick={toggle}
      disabled={pending}
      className={cn(
        "flex h-11 items-center justify-center gap-2 rounded-full border border-[var(--gold-border)] bg-black/90 px-4 text-sm backdrop-blur",
        !showLabel && "w-11 px-0",
        on ? "text-rose-400" : "text-[var(--gold)]",
      )}
    >
      <Heart className={cn("h-5 w-5", on && "fill-current")} />
      {showLabel && <span>{on ? "Saved to Favourites" : "Save to Favourites"}</span>}
    </button>
  );
}
