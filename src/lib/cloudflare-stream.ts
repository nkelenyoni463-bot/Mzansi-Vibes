type LiveInput = {
  uid?: string;
  rtmps?: {
    url?: string;
    streamKey?: string;
    key?: string;
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function callCloudflare(path: string, init?: RequestInit): Promise<unknown> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    throw new Error("Cloudflare Stream is not configured");
  }

  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/live_inputs${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiToken}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
    cache: "no-store",
  });
  let payload: unknown = null;
  if (response.status !== 204) payload = await response.json();
  if (!response.ok) {
    throw new Error(`Cloudflare Stream request failed (${response.status})`);
  }
  if (isRecord(payload) && payload.success === false) {
    throw new Error("Cloudflare Stream rejected the request");
  }
  return payload;
}

function liveInputFrom(payload: unknown): LiveInput {
  if (!isRecord(payload) || payload.success !== true || !isRecord(payload.result)) {
    throw new Error("Cloudflare Stream did not return this live input");
  }

  const result = payload.result;
  const uid = typeof result.uid === "string" ? result.uid : undefined;
  const rtmps = result.rtmps;
  if (rtmps !== undefined && !isRecord(rtmps)) {
    throw new Error("Cloudflare Stream did not return this live input");
  }
  return {
    uid,
    ...(isRecord(rtmps) && {
      rtmps: {
        url: typeof rtmps.url === "string" ? rtmps.url : undefined,
        streamKey: typeof rtmps.streamKey === "string" ? rtmps.streamKey : undefined,
        key: typeof rtmps.key === "string" ? rtmps.key : undefined,
      },
    }),
  };
}

export async function createLiveInput(name: string): Promise<LiveInput & { uid: string }> {
  const payload = await callCloudflare("", {
    method: "POST",
    body: JSON.stringify({ meta: { name }, recording: { mode: "off" } }),
  });
  const input = liveInputFrom(payload);
  if (!input.uid || !input.rtmps?.url || !input.rtmps.streamKey) {
    throw new Error("Cloudflare Stream returned incomplete broadcast credentials");
  }
  return { ...input, uid: input.uid };
}

export async function getLiveInput(inputId: string): Promise<LiveInput> {
  const payload = await callCloudflare(`/${encodeURIComponent(inputId)}`, { method: "GET" });
  return liveInputFrom(payload);
}

export async function disableLiveInput(inputId: string): Promise<void> {
  await callCloudflare(`/${encodeURIComponent(inputId)}`, {
    method: "PUT",
    body: JSON.stringify({ enabled: false }),
  });
}

export async function deleteLiveInput(inputId: string): Promise<void> {
  await callCloudflare(`/${encodeURIComponent(inputId)}`, { method: "DELETE" });
}
