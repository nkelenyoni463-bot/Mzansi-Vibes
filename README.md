# ZIYAWA

South African club/venue discovery marketplace. Club owners subscribe at **R200/month** via PayFast. Vibe seekers browse, filter, and favorite venues.

## Stack

- Next.js 15 (App Router) + React 19
- Tailwind CSS 4 + custom UI (shadcn-style)
- Supabase (Postgres, Auth, Storage, RLS)
- PayFast recurring billing + ITN webhook

## Setup

1. Install [Node.js 20+](https://nodejs.org/) if it is not already on your PATH.
2. Copy environment variables:

```bash
copy .env.example .env.local
```

3. Create a Supabase project. Apply every file in `supabase/migrations/` in numeric order (or use `npx supabase db push`).
4. Auth settings: disable email confirmation for local testing (or keep it on — owners will finish listing after first login).
5. Add your emails to `ADMIN_EMAILS` (comma-separated). Those accounts become admins after login via `/api/auth/bootstrap`.
6. PayFast: sandbox merchant ID/key/passphrase. Set `notify_url` publicly (ngrok or Vercel) so ITN can reach `/api/payfast/notify`.
7. Install and run:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy (Vercel)

- Set all `.env.example` keys in the Vercel project.
- `NEXT_PUBLIC_SITE_URL` must be the production HTTPS origin (used for PayFast return/notify URLs).
- Supabase Auth redirect URLs must include your Vercel domain.

## Key routes

| Path | Role |
| --- | --- |
| `/` `/search` `/events` `/clubs/[id]` | Public discovery |
| `/register` `/favorites` | Vibe seekers |
| `/register/owner` `/subscribe` `/dashboard` | Club owners |
| `/admin` | Admins |
| `/privacy` | POPIA policy + Information Officer |

## Payments

ITN handler: `POST /api/payfast/notify` — MD5 signature + PayFast server validation. Successful payment sets club `status = active`. Failed payments lapse the subscription; after a 5-day grace window the listing is hidden (`canceled`).

## ZIYAWA LIVE

ZIYAWA LIVE uses Cloudflare Stream Live Inputs. It supports venue-camera and DJ/performance broadcasts over RTMPS and HLS playback. The implementation does not mark a stream LIVE until provider confirmation is received.

### Required external setup

1. Create or use a Cloudflare account with Stream enabled.
2. Record the Cloudflare account ID.
3. Create an API token with account Stream Live Input and Stream permissions.
4. For HLS playback, record the Stream customer code shown in the Cloudflare Stream customer domain.
5. Register `https://<public-domain>/api/live/webhooks/cloudflare` as a Cloudflare Stream webhook.
6. Create a webhook secret in Cloudflare and set it locally in `STREAM_PROVIDER_WEBHOOK_SECRET`.
7. Configure your production domain as an allowed playback domain in Cloudflare Stream.
8. Have the venue owner complete POPIA/privacy, premises authority and music/performer rights confirmations.

Set these server-side variables in `.env.local` or the deployment environment:

```text
STREAM_PROVIDER=cloudflare
STREAM_PROVIDER_ACCOUNT_ID=<account-id>
STREAM_PROVIDER_CUSTOMER_CODE=<customer-code>
STREAM_PROVIDER_API_TOKEN=<stream-api-token>
STREAM_PROVIDER_WEBHOOK_SECRET=<webhook-secret>
LIVE_RECONNECT_GRACE_SECONDS=180
LIVE_MAX_DURATION_SECONDS=14400
```

Never paste provider secrets into source control or chat. `STREAM_PROVIDER_API_TOKEN` and `STREAM_PROVIDER_WEBHOOK_SECRET` are server-only. The browser receives only an owner-only ingest URL and stream key when explicitly requested.

### Database migration

Run the existing migrations in numeric order in the Supabase SQL editor or through the Supabase CLI:

```bash
npx supabase db push
```

Apply all migrations in numeric order with `npx supabase db push`. Migration `0008_venue_drinks.sql` creates the venue-owned drinks menu, owner/public row-level security policies, and the `drink-images` Supabase Storage bucket.

The public drinks search is at `/drinks`; venue menus are at `/clubs/<id>/drinks`. Owners manage products, package sizes, prices, availability and images from the separate `/dashboard/drinks` page linked on their owner dashboard. Venue menus are populated by owners; ZIYAWA does not claim exhaustive South African product coverage.

### Local broadcast testing

1. Start the app with `npm run dev`.
2. Log in as a `club_owner` for an active club.
3. Open `/dashboard`, select `Live`, and choose a broadcast type.
4. Complete both privacy and rights acknowledgements.
5. Create an immediate or scheduled broadcast.
6. Use `Prepare connection` and `Show connection details`.
7. Connect OBS, a phone RTMP app or a compatible encoder using the displayed RTMPS server and stream key.
8. Start sending video in the encoder.
9. Confirm Cloudflare webhook delivery and verify `/live` changes to LIVE only after provider confirmation.
10. Open `/live/<broadcast-id>` on desktop and mobile.
11. End the broadcast from the studio and confirm it leaves the public live listing.

The Cloudflare HLS webhook is idempotent and signature-verified. Duplicate delivery is ignored through `live_broadcast_events.provider_event_id`.

### Reconciliation and limits

The reconcile endpoint is `POST /api/live/[id]/reconcile` and requires owner or admin access. Call it when a webhook was missed or status appears stale. The default reconnect grace is 180 seconds and the default maximum duration is 4 hours. Adjust only for approved operating and cost policy.

### Production deployment

- Set all provider variables and the Supabase service role key in Vercel.
- Set `NEXT_PUBLIC_SITE_URL` to the public HTTPS origin.
- Register the public webhook URL in Cloudflare.
- Configure the production playback domain.
- Use Cloudflare credentials with least privilege and rotate them through the dashboard.
- Before public launch, complete South African legal review of the POPIA notice, camera placement, signage, rights/licensing, takedown and retention policy.

### Manual acceptance checklist

- [ ] Anonymous users cannot open owner studio or call protected Live mutations.
- [ ] Owner A cannot create, credential, start or end Owner B's broadcast.
- [ ] Non-admins cannot call moderation endpoints.
- [ ] Venue camera and DJ/performance broadcasts can be created.
- [ ] Scheduled sessions edit and cancel correctly.
- [ ] Database status remains non-LIVE until verified provider webhook/reconciliation.
- [ ] Invalid webhook signatures return 401.
- [ ] Duplicate/out-of-order webhooks cannot revive ended/suspended broadcasts.
- [ ] Concurrent venue start attempts return only one active stream.
- [ ] Ended streams disappear from live listing and watch route.
- [ ] Stream key is never returned by public APIs or included in public HTML/database policies.
- [ ] Reports and emergency stop/suspension work.
- [ ] Desktop and mobile playback, reconnect, ended and error states work.
- [ ] Existing registration, login, search, favorites, club profile, gallery, food, owner/admin dashboards, subscriptions and PayFast flows pass regression testing.
