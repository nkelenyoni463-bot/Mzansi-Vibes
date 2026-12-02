type CloudflareInput = {
  uid: string;
  status?: string;
  rtmps?: { url?: string; streamKey?: string; key?: string };
  rtmpsPlayback?: { url?: string };
};

function config() {
  const accountId = process.env.STREAM_PROVIDER_ACCOUNT_ID;
  const token = process.env.STREAM_PROVIDER_API_TOKEN;
  if (!accountId || !token) throw new Error("Cloudflare Stream is not configured");
  return { accountId, token };
}

async function request(path: string, init: RequestInit = {}) {
  const { accountId, token } = config();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(init.headers || {}),
      },
      signal: controller.signal,
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
      throw new Error(json.errors?.[0]?.message || `Cloudflare Stream request failed (${res.status})`);
    }
    return json.result as CloudflareInput & Record<string, unknown>;
  } finally {
    clearTimeout(timeout);
  }
}

export async function createLiveInput(name: string) {
  return request("/stream/live_inputs", {
    method: "POST",
    body: JSON.stringify({
      meta: { name },
      recording: { mode: "off" },
    }),
  });
}

export async function getLiveInput(inputId: string) {
  return request(`/stream/live_inputs/${encodeURIComponent(inputId)}`);
}

export async function deleteLiveInput(inputId: string) {
  return request(`/stream/live_inputs/${encodeURIComponent(inputId)}`, { method: "DELETE" });
}

export function isProviderConnected(input: CloudflareInput & Record<string, unknown>) {
  const status = String(input.status || "").toLowerCase();
  return status === "connected" || status === "live";
}
