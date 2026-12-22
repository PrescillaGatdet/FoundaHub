# Founda

Founda is a community for founders in Canada and the US. Founders share what they're
building, ask questions and get answers from people who have done it, join small
masterminds, book mentors, take courses, and work alongside each other in live rooms.

## Features

- **Feed and updates.** Posts, videos, reactions and comments from the people you follow.
- **Q&A.** Questions with answers, votes and accepted answers.
- **AI Founder Agent.** An assistant for pricing, hiring and fundraising questions. Its
  answers draw on what members have shared publicly on Founda.
- **Private Masterminds.** Small groups with their own posts. Organisers set the price.
- **Mentorship.** Mentor profiles, bookable times, bookings and reviews.
- **Training and courses.** Courses with lessons, progress tracking and tier-based access.
- **Events** with RSVPs, and **stories** (the blog) with an editorial review step.
- **Live Workspace.** Video co-working rooms that count your focus hours.
- **Co-founder matching and network.** Listings, intro requests and follows.
- **Membership and billing.** Free, Access, Pro and Elite tiers, paid through Stripe.

## Stack

- [Next.js 16](https://nextjs.org) (App Router, Server Actions), React 19, TypeScript and
  Tailwind CSS 4.
- [Supabase](https://supabase.com) for Postgres and Auth. Row-level security is on for
  every table.
- [Prisma 7](https://www.prisma.io) for database access, with the `pg` driver adapter.
- [Cloudflare Workers](https://workers.cloudflare.com) for hosting, through
  `@opennextjs/cloudflare`.
- Workers AI, reached through AI Gateway, for the Founder Agent.
- Hyperdrive for database connections, and R2 for file storage.
- Stripe for memberships and payments.

## Getting started

You need Node.js 20 or later and a Supabase project. To run Supabase locally instead,
you also need Docker; see [Local Supabase](#local-supabase).

```bash
npm install                 # also generates the Prisma clients
cp .env.example .env        # then fill in the values
npx prisma migrate deploy   # create the tables
npm run db:check-rls        # confirm row-level security is on everywhere
npm run db:seed             # optional: demo members and content
npm run dev                 # http://localhost:3000
```

`.env.example` explains every variable and where to find it.

Without Stripe keys, development runs billing in preview mode: plans switch on without
any charge. The AI Founder Agent needs a Cloudflare account that is signed in with
Wrangler (`npx wrangler login`) and has a workers.dev subdomain.

### Local Supabase

```bash
npm run db:start            # starts Supabase in Docker
```

Point `DATABASE_URL` and the Supabase variables in `.env` at the local URLs that this
command prints.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build (Node) |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Create a migration from changes to `prisma/schema.prisma` |
| `npm run db:seed` | Load demo content |
| `npm run db:reset` | Drop, migrate again and reseed |
| `npm run db:check-rls` | Fail if any table is missing row-level security |
| `npm run storage:setup` | Prepare the uploads bucket and test an upload |
| `npm run stripe:setup` | Create the Stripe prices and billing portal |
| `npm run preview` | Build for Cloudflare and run it locally |
| `npm run deploy` | Build for Cloudflare and deploy |

## Project layout

```
app/
  (site)/          public pages: home, pricing, blog, about, sign-in
  (app)/           the signed-in app: feed, questions, agent, groups, mentors, ...
  api/             route handlers (agent streaming, Stripe webhook, workspace)
  *-actions.ts     server actions, one file per feature
components/        React components, grouped by feature
lib/
  data/            data layer: every read and write checks who is asking
  ai/              Workers AI client
  supabase/        Supabase auth clients
  membership/      tier definitions and limits
prisma/            schema, migrations and seed data
scripts/           setup and checks
docs/              product plan and design notes
```

Pages and actions never query the database directly. They call functions in `lib/data`,
which check who is signed in and what they're allowed to do, and return only the fields
the page needs.

## Deploying

Founda runs on Cloudflare Workers. `wrangler.jsonc` defines its bindings:

- **Hyperdrive** connects to Supabase.
- **R2** stores uploads.
- **AI** runs the Founder Agent, through AI Gateway.

Create the Hyperdrive config and the R2 bucket, add the secrets with
`npx wrangler secret put`, then run:

```bash
npm run deploy
```

The product plan and build phases are in [docs/founda.md](docs/founda.md).
