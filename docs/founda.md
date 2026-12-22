# Founda

Founda is the community for founders building in Canada and the United States: a public website, plus a signed-in web app where founders share progress, learn from people a few steps ahead, and work alongside each other on live video. A native app (Expo) comes after the web launch.

## What was agreed

| Area | Decision |
|---|---|
| Market | Canada and the US. English at launch; all copy translatable so French can follow. |
| Order | Website first (public site + web app, installable as a PWA). Native apps later. |
| Hosting | Cloudflare Workers via `@opennextjs/cloudflare`. No Vercel. |
| Database & auth | Supabase: Postgres (through Cloudflare Hyperdrive) and Supabase Auth. |
| Files & video | Cloudflare R2 (uploads), Cloudflare Stream (video posts), Cloudflare Realtime (workspace video). |
| AI | Cloudflare Workers AI behind AI Gateway, with daily limits per membership tier. |
| Payments | Stripe, Stripe Connect (mastermind organisers) and Stripe Tax. USD and CAD. |
| Email | Resend until Cloudflare's own email sending is ready. |
| Design | Clean, light-first with dark mode. Real photos or initials, never emoji or generated faces. One brand colour. |
| Writing | No comparisons to other platforms anywhere: copy, code or docs. |
| Compliance | CASL express consent for marketing email; data download and account deletion; data in North America; each member's own time zone. |
| Removed for launch | Portfolio (returns as "Companies we've helped build", real companies only), Services, and the sidebar's "Founda" section (Dashboard, Apply to Programs, Membership) until programs are set and funded. Dashboard and Membership remain in the account menu. |

## Build phases

1. **Foundation and design** — *done*
   - Next.js 16.4, Postgres on Supabase, Supabase Auth (email + password, sign-in links), Cloudflare Workers build.
   - Design system (light and dark), app shell with the agreed sidebar, public homepage, feed with video links, likes and comments, member profiles, settings, search, restyled Live Workspace.
2. **Core community** — *done, awaiting review*
   - Network: member directory with search and role filters, one-way following, follower counts, a Following feed tab, follow suggestions.
   - Co-founder Matching: opt-in listings, filters, intro requests with a note (10 a week); emails are shared only when an intro is accepted, and declines are never shown to the sender.
   - Uploads: profile photos, cover images, photo and video posts. Browser uploads straight to storage with a signed URL that only accepts the approved type and exact size; photos are resized and stripped of location data first; uploads are single-use and deleted with their post.
   - Feed: "All Content" mixes posts, progress updates and Q&A; "Updates" shows only progress updates, which founders mark in the composer and can fill with optional Shipped, Numbers and Need help with fields.
   - Q&A and Events rebuilt on the design system; event times and all workspace hours, weeks and streaks use each member's own time zone.
   - Deferred until the Cloudflare account exists: workspace video on Cloudflare Realtime (the current direct connections handle rooms of up to about 6), and Cloudflare Stream for video (videos are stored on R2 and played as files for now).
3. **Learning and money** — *done, awaiting review; payments wait on a Stripe account*
   - Membership on Stripe: Community (free), Founder Access and Founder Pro, monthly or annual, in USD or CAD (picked from the visitor's country, changeable on the pricing page). Elite and Venture Partner are hidden until they are ready to sell. Stripe Checkout signs members up; the Stripe customer portal handles cards, invoices, plan changes and cancelling. Only the webhook grants or removes access.
   - Masterminds: any member can propose one with their own price (free, monthly or one-time, from $5), seat limit and open or by-request joining. Staff approve each one from Admin before it is listed, and set the platform fee (15% by default). Paid organisers connect payouts with Stripe Connect Express; members pay Founda and the organiser's share is transferred automatically. Organisers approve requests, run the members' feed (posts, replies, pins) and edit details; prices can't change after launch.
   - Admin area (staff only): mastermind review, blog review, courses.
   - Mentorship: mentors confirm or decline free session requests (with a call link), members can't double-book, cancelling gives the free session back, and reviews follow completed sessions. Paid sessions are marked "opening soon".
   - Training & Courses: catalogue, lessons with progress, plan-included courses, single-course purchase, staff course editor.
   - Blog: public, readable without signing in. Members write stories and send them for review; staff publish, send back with a note, or unpublish.
   - Until there is a Stripe account, billing runs in test mode on local machines: checkouts and payouts complete instantly without charging anyone. Production refuses payments until Stripe is configured.
4. **AI and growth** — *plan approved 2026-12-21; building in three parts, each reviewed before the next*
   - **4A. AI Founder Agent** — *in progress*. Full page at `/agent`: conversation history (rename, delete), streamed answers, grounded in Founda's public content (Q&A, published stories, courses, events) with source links, never in private content. Search across a member's own chats and Founda content with Postgres full-text search. Daily message limits per tier (Community 5, Founder Access 25, Founder Pro 200), reset at midnight in the member's time zone. Workers AI through the `founda` AI Gateway, which keeps **usage numbers only, never conversation text**. No legal, tax or investment advice stated as fact; no invented members, investors or numbers.
   - **4B. Grow** — Funding (filters; external link, double opt-in intro, or Founda's own form; Founda's own fund always badged), Software Perks (direct or staff-approved claims; staff manage partners), Startup Jobs (salary range required for pay-transparency laws; applications with résumé). **Expert Consultants is held back** and keeps its placeholder; mentors' paid sessions stay "opening soon".
   - **4C. Marketplace and Deal Flow** — New Launches; investor verification by staff before any Deal Flow access; Matched Startups (founders opt in and choose what is visible); My Pipeline (private board per investor); Buy / Sell a Company (public summary, seller-approved data room requests, NDA). **Introductions are free**: Founda takes no fee and handles no money in a sale.
   - All directory sections (Funding, Perks, Jobs, Launches, Buy / Sell) **launch empty** with an "add the first one" prompt: no invented listings.
   - Cleanup along the way: replace emoji logo fields with uploads or initials, remove the unused `@anthropic-ai/sdk`, rate-limit new forms, RLS on every new table.
5. **Launch readiness** — data download and account deletion, email (Resend), admin area, legal pages from counsel, accessibility and performance pass, production deploy.
6. **After launch, when programs are set and funded** — the "Founda" sidebar section returns with Apply to Programs and Founda's services.

Sections not yet rebuilt appear in the sidebar and open a short "being rebuilt in phase N" page (`app/(app)/[section]/page.tsx`, driven by `lib/nav.ts`).

## Running it locally

Requires Node 24 and Docker Desktop.

```bash
npm install
npm run db:start        # local Supabase: Postgres, Auth, Studio (http://127.0.0.1:54323), Mailpit (http://127.0.0.1:54324)
npx prisma migrate dev  # create tables
npm run db:seed         # demo content + demo sign-ins
npm run storage:setup   # uploads bucket (local Supabase Storage) + a signed-upload round trip
npm run dev             # http://localhost:3000
```

Demo sign-ins (local only): any seeded `@founda.local` address with password `founda-demo`, for example `alex@founda.local` (founder), `priya@founda.local` (investor), `sarah@founda.local` (mentor). Sign-in link emails land in Mailpit.

## Deploying (Cloudflare + Supabase)

0. **R2 (uploads)**: create the `founda-uploads` bucket, give it a public custom domain (`STORAGE_PUBLIC_URL`), add a CORS rule allowing `PUT` with `Content-Type` from the site's origin, create an API token limited to that bucket, and set the `STORAGE_*` values (see `.env.example`). `npm run storage:setup` verifies the round trip.
1. **Supabase**: create a project in Canada (Central) or US East. Copy the URL and publishable key into `.env` / build environment, and the secret key into `SUPABASE_SECRET_KEY` for admin scripts. Run `npx prisma migrate deploy` against its direct connection string. In Auth settings, set the site URL and redirect URLs to the production domain and turn on email confirmations.
2. **Hyperdrive**: `npx wrangler hyperdrive create founda-db --connection-string="<Supabase direct connection string>"`, then put the id in `wrangler.jsonc`.
3. **Build environment**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL` must be set when building (they are compiled into the browser bundle).
4. **Stripe**: in the Stripe dashboard turn on Connect (Express accounts, Canada and the US) and, if collecting sales tax, Stripe Tax. Set `STRIPE_SECRET_KEY`, run `npm run stripe:setup` once (creates the plan prices and the customer portal configuration) and set the `STRIPE_PORTAL_CONFIGURATION` it prints. Add a webhook endpoint at `https://<domain>/api/stripe/webhook`, listening to the events listed in `.env.example`, including Connect events, and set `STRIPE_WEBHOOK_SECRET`. Set `BILLING_MODE=stripe`, and `STRIPE_TAX=on` if Stripe Tax is set up.
5. **Deploy**: `npm run deploy`. On Windows, run builds in WSL or let Cloudflare Workers Builds / CI build on Linux: the adapter creates symlinks that Windows only allows in Developer Mode.

## Notes for whoever works on this next

- Every table has row-level security switched on with no policies, so Supabase's public REST API can read nothing; the app talks to Postgres only through Prisma on the server. Repeat the RLS block in any migration that adds a table.
- Prisma generates two clients from one schema: `app/generated/prisma` (Node: dev, seed, scripts) and `app/generated/prisma-workers` (Cloudflare, with the query engine's WebAssembly bundled, since Workers forbid compiling it at runtime). `npm run preview` / `npm run deploy` set `FOUNDA_TARGET=cloudflare`, and `next.config.ts` swaps in the Workers client.
- Verified on 2026-11-27: Linux build with `@opennextjs/cloudflare` 1.20.19, then every signed-in page, the proxy redirect and the workspace API in the local Workers runtime against Supabase through the Hyperdrive binding.
- `lib/prisma.ts` gives each Workers request its own client (a Worker cannot reuse another request's socket) and shares one client under Node.
- `proxy.ts` refreshes Supabase sessions and redirects signed-out visitors. Next.js 16 runs Proxy on the Node.js runtime, which the Cloudflare adapter supports as experimental; it is verified in the local Workers runtime, and must be re-checked on each adapter upgrade.
- The data layer (`lib/data/*`) authorizes every read and write; pages and the proxy only make optimistic checks.
- **Keep email confirmation on in Supabase, in every environment.** An existing member row is claimed by a new sign-in only when Supabase reports the email confirmed; with confirmation off, Supabase marks every address confirmed and anyone could claim an invited member's row by signing up with their email. Staff rows are never claimed automatically.
- Uploads that are requested but never finished leave a pending row (and possibly an object). A daily Cron Trigger should delete pending uploads older than a day, and their objects (Phase 5).
- Not yet in place (Phase 5): rate limits on sign-up, posting and commenting (Cloudflare rate-limiting rules plus Turnstile on public forms). Investor role is self-selected at sign-up and only changes navigation today; Deal Flow must verify investors before showing founders' private data.
- `npm audit`: three high advisories remain in the Prisma CLI's config loader (`effect`). The CLI only runs on developer machines and in CI, never in the deployed app; the only offered fix is a downgrade to Prisma 6.
