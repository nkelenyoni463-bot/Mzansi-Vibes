"use client";

import { useEffect, useRef, useState } from "react";

export function AmbientMusic() {
  const [status, setStatus] = useState("");
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0.28;
    let active = true;

    function removeInteractionListeners() {
      window.removeEventListener("pointerdown", resumeAfterInteraction);
      window.removeEventListener("keydown", resumeAfterInteraction);
    }

    function resumeAfterInteraction() {
      removeInteractionListeners();
      if (!audio.paused) return;
      void audio.play().then(
        () => {
          if (active) setStatus("");
        },
        () => {
          if (active) setStatus("Background music could not be started.");
        },
      );
    }

    window.addEventListener("pointerdown", resumeAfterInteraction, { once: true, passive: true });
    window.addEventListener("keydown", resumeAfterInteraction, { once: true });
    void audio.play().then(
      () => {
        removeInteractionListeners();
        if (active) setStatus("");
      },
      () => {
        if (active) setStatus("Background music starts after your first interaction.");
      },
    );

    return () => {
      active = false;
      removeInteractionListeners();
      audio.pause();
    };
  }, []);

  return (
    <>
      <audio
        ref={audioRef}
        src="/music/ziyawa-background.mp3"
        autoPlay
        preload="auto"
        loop
        onError={() => {
          setStatus("The background music could not be loaded.");
        }}
      />
      <span className="sr-only" role="status" aria-live="polite">{status}</span>
    </>
  );
}
