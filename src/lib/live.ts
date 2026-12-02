import type { LiveBroadcastStatus } from "@/lib/types";

export const LIVE_ALLOWED_TRANSITIONS: Record<LiveBroadcastStatus, LiveBroadcastStatus[]> = {
  DRAFT: ["SCHEDULED", "PREPARING", "FAILED", "CANCELLED"],
  SCHEDULED: ["PREPARING", "CANCELLED", "FAILED"],
  PREPARING: ["READY", "LIVE", "FAILED", "CANCELLED", "SUSPENDED", "ENDED"],
  READY: ["LIVE", "FAILED", "CANCELLED", "SUSPENDED", "ENDED"],
  LIVE: ["RECONNECTING", "ENDED", "FAILED", "SUSPENDED"],
  RECONNECTING: ["LIVE", "ENDED", "FAILED", "SUSPENDED"],
  ENDED: [],
  FAILED: ["PREPARING", "CANCELLED"],
  CANCELLED: [],
  SUSPENDED: ["ENDED", "FAILED"],
};

export function isLiveTransitionAllowed(from: LiveBroadcastStatus, to: LiveBroadcastStatus) {
  return LIVE_ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function liveHlsUrl(playbackId: string | null) {
  if (!playbackId) return null;
  const code = process.env.STREAM_PROVIDER_CUSTOMER_CODE;
  if (!code) return null;
  return `https://customer-${code}.cloudflarestream.com/${playbackId}/manifest/video.m3u8`;
}
