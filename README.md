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
7. For live streaming, configure `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, and `CLOUDFLARE_STREAM_CUSTOMER_CODE`.
8. Install and run:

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
| `/live` | Public live broadcasts |
| `/register` `/favorites` | Vibe seekers |
| `/register/owner` `/subscribe` `/dashboard` `/dashboard/live` | Club owners |
| `/admin` | Admins |
| `/privacy` | POPIA policy + Information Officer |

### Production deployment

- Set the Supabase service role key in Vercel.
- Set `NEXT_PUBLIC_SITE_URL` to the public HTTPS origin.

## Payments

ITN handler: `POST /api/payfast/notify` — MD5 signature + PayFast server validation. Successful payment sets club `status = active`. Failed payments lapse the subscription; after a 5-day grace window the listing is hidden (`canceled`).

### Manual acceptance checklist

- [ ] Existing registration, login, search, favorites, club profile, gallery, food, owner/admin dashboards, subscriptions and PayFast flows pass regression testing.
