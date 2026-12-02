import { describe, expect, it } from "vitest";
import { isLiveTransitionAllowed } from "@/lib/live";

describe("live lifecycle transitions", () => {
  it("allows provider confirmation to make a stream live", () => {
    expect(isLiveTransitionAllowed("READY", "LIVE")).toBe(true);
  });

  it("does not allow a client transition to revive an ended stream", () => {
    expect(isLiveTransitionAllowed("ENDED", "LIVE")).toBe(false);
  });

  it("allows reconnecting to return to live", () => {
    expect(isLiveTransitionAllowed("RECONNECTING", "LIVE")).toBe(true);
  });

  it("does not allow reconnecting from cancelled", () => {
    expect(isLiveTransitionAllowed("CANCELLED", "RECONNECTING")).toBe(false);
  });
});
