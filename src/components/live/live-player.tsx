"use client";

import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";

export function LivePlayer({ url, poster, title }: { url: string | null; poster: string | null; title: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState(url ? "Loading live stream…" : "Stream unavailable");

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;
    let hls: Hls | null = null;
    if (Hls.isSupported()) {
      hls = new Hls({ maxBufferLength: 12, backBufferLength: 30 });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => setStatus(""));
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) setStatus(data.type === Hls.ErrorTypes.NETWORK_ERROR ? "Reconnecting…" : "Playback error");
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = url;
      video.addEventListener("loadedmetadata", () => setStatus(""));
    } else {
      setStatus("This browser cannot play HLS streams");
    }
    video.addEventListener("waiting", () => setStatus("Reconnecting…"));
    video.addEventListener("playing", () => setStatus(""));
    video.addEventListener("error", () => setStatus("Playback error"));
    return () => {
      hls?.destroy();
    };
  }, [url]);

  return (
    <div className="live-player">
      {url ? (
        <video
          ref={videoRef}
          controls
          muted
          playsInline
          poster={poster || undefined}
          aria-label={`Watch ${title}`}
          className="live-player-video"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        poster ? <img src={poster} alt="" className="live-player-poster" /> : <div className="live-player-offline">Stream unavailable</div>
      )}
      {status && <div className="live-player-status" role="status">{status}</div>}
    </div>
  );
}
