"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { GalleryImage } from "@/lib/types";

export function Gallery({ images }: { images: GalleryImage[] }) {
  const [index, setIndex] = useState(0);
  if (!images.length) {
    return <p className="text-sm text-zinc-400">No photos yet. Owners can add them from the dashboard.</p>;
  }
  const current = images[index];
  return (
    <div>
      <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border border-[var(--gold-border)]">
        <Image
          src={current.image_url}
          alt={current.caption || "Venue photo"}
          fill
          unoptimized
          className="object-cover"
          sizes="100vw"
        />
        {images.length > 1 && (
          <>
            <button
              className="absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-[var(--gold)]"
              onClick={() => setIndex((i) => (i === 0 ? images.length - 1 : i - 1))}
              aria-label="Previous photo"
            >
              <ChevronLeft />
            </button>
            <button
              className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-[var(--gold)]"
              onClick={() => setIndex((i) => (i + 1) % images.length)}
              aria-label="Next photo"
            >
              <ChevronRight />
            </button>
          </>
        )}
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
        {images.map((img, i) => (
          <button
            key={img.id}
            onClick={() => setIndex(i)}
            className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border ${i === index ? "border-[var(--gold)]" : "border-transparent"}`}
          >
            <Image src={img.image_url} alt="" fill unoptimized className="object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}
