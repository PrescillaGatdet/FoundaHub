import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bot,
  CalendarDays,
  Check,
  Compass,
  MessagesSquare,
  MicOff,
  PiggyBank,
  UsersRound,
  Video,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { getCurrentUser } from "@/lib/data/auth";

export const metadata = { title: { absolute: "Founda — where founders build together" } };

const FEATURES = [
  {
    icon: Video,
    title: "Live Workspace",
    body: "Join a room, turn on your camera and get to work next to other founders. Your focus hours are counted for you.",
  },
  {
    icon: UsersRound,
    title: "Private Masterminds",
    body: "Small groups run by founders who have done it before. Each organiser sets the price, one-time or monthly.",
  },
  {
    icon: Compass,
    title: "Mentorship",
    body: "Book time with operators who have scaled what you're building, from a 20-minute intro to an architecture review.",
  },
  {
    icon: MessagesSquare,
    title: "Founder Feed and Q&A",
    body: "Share wins and lessons, post videos, and ask the questions you'd rather not ask in public. Experienced founders answer.",
  },
  {
    icon: PiggyBank,
    title: "Funding and perks",
    body: "Grants, angels and funds for Canadian and US founders, plus credits on the software you already pay for.",
  },
  {
    icon: Bot,
    title: "AI Founder Agent",
    body: "An assistant that knows what founders here have learned, for the 11pm questions about pricing, hiring and fundraising.",
  },
];

export default async function HomePage() {
  if (await getCurrentUser()) redirect("/feed");

  return (
    <>
      {/* Hero */}
      <section className="border-b border-line bg-bg">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-[1fr_1.05fr] lg:py-24">
          <div>
            <p className="text-sm font-semibold text-brand-text">For founders in Canada and the US</p>
            <h1 className="mt-3 text-4xl font-semibold leading-[1.1] tracking-tight text-ink sm:text-5xl">
              Build your company alongside founders doing the same.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              Founda is where founders work together on live video, learn from people a few steps ahead, and find mentors, funding
              and their first hires.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/sign-up" className="btn-primary h-11 px-5 text-[15px]">
                Join Founda free
              </Link>
              <Link href="#features" className="btn-ghost h-11 px-5 text-[15px]">
                See what&apos;s inside
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              {["Free to join", "No credit card needed", "Cancel paid plans any time"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-brand-text" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <WorkspacePreview />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-16 bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-ink">Everything a founder needs, in one place</h2>
            <p className="mt-3 text-lg text-muted">
              The people, the accountability and the resources that usually take years of introductions to find.
            </p>
          </div>
          <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="bg-surface p-6">
                <span className="grid h-10 w-10 place-items-center rounded-md bg-brand-soft text-brand-text">
                  <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
                </span>
                <h3 className="mt-4 font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workspace spotlight */}
      <section id="workspace" className="scroll-mt-16 border-y border-line bg-bg">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2">
          <FocusPreview />
          <div>
            <p className="text-sm font-semibold text-brand-text">Live Workspace</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Seeing others put in the hours makes it easier to put in yours.</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted">
              Building a company alone is hard to sustain. Open a room, say what you&apos;re working on, and work alongside founders
              doing the same thing at the same time.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                ["Hours you can trust", "Time is counted by the server while you're in a room, not by a timer you could forget to stop."],
                ["Quiet by default", "Cameras on, microphones off. Say hello between sprints if you want to."],
                ["Rooms for how you work", "Deep focus, build sprints with a goal, or an open floor for company."],
              ].map(([title, body]) => (
                <li key={title} className="flex gap-3">
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-brand-text" aria-hidden />
                  <span>
                    <span className="font-semibold text-ink">{title}.</span> <span className="text-muted">{body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Masterminds */}
      <section className="bg-surface">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold text-brand-text">Private Masterminds</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">A small room of founders who have been where you are going.</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted">
              Masterminds are invite-only groups led by experienced founders in your industry. Organisers set their own price, one-time
              or monthly, and get paid directly.
            </p>
            <Link href="/sign-up" className="link mt-6 inline-flex items-center gap-1.5 text-[15px]">
              Browse masterminds <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <MastermindPreview />
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-line bg-bg">
        <div className="mx-auto max-w-6xl px-5 py-20 text-center">
          <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-ink">Your next hour of work is better with company.</h2>
          <p className="mx-auto mt-3 max-w-xl text-lg text-muted">Join free, set up your profile, and step into your first room today.</p>
          <div className="mt-8 flex justify-center gap-3">
            <Link href="/sign-up" className="btn-primary h-11 px-6 text-[15px]">
              Join Founda free
            </Link>
            <Link href="/pricing" className="btn-ghost h-11 px-6 text-[15px]">
              See pricing
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

/* ---------------------------------------------------------------------------
   Product previews: built from the same components as the app, so the
   homepage shows what members actually get.
--------------------------------------------------------------------------- */

const TILES = [
  { name: "Maya Okonkwo", color: "#3F6F73", goal: "Carrier onboarding doc", clock: "1:42:10", today: "3h 05m" },
  { name: "Sam Whitfield", color: "#8A5A44", goal: "Billing webhook fix", clock: "0:38:44", today: "1h 50m" },
  { name: "Lena Vogt", color: "#6B5B95", goal: "Beta launch email", clock: "0:55:02", today: "2h 20m" },
  { name: "Devon Park", color: "#7A6A4F", goal: "Q1 hiring plan", clock: "2:10:31", today: "4h 12m" },
];

function WorkspacePreview() {
  return (
    <div className="card overflow-hidden shadow-pop" aria-label="Preview of a Live Workspace room" role="img">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-soft text-brand-text">
            <Video className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <div className="text-sm font-semibold text-ink">Deep Work</div>
            <div className="text-xs text-muted">Cameras on, mics off</div>
          </div>
        </div>
        <span className="flex items-center gap-1.5 rounded-md bg-surface-3 px-2 py-1 text-xs font-semibold text-ink">
          <span className="h-1.5 w-1.5 rounded-full bg-live" aria-hidden />4 working
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 bg-surface-2 p-2">
        {TILES.map((t) => (
          <div key={t.name} className="relative aspect-video overflow-hidden rounded-md bg-neutral-900">
            <div className="absolute inset-0 grid place-items-center">
              <Avatar name={t.name} color={t.color} size={48} />
            </div>
            <span className="absolute left-2 top-2 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
              <span className="h-1 w-1 rounded-full bg-emerald-400" aria-hidden />
              {t.clock}
            </span>
            <span className="absolute right-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-neutral-200">
              {t.today} today
            </span>
            <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-2.5 pb-1.5 pt-5">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-white">
                {t.name}
                <MicOff className="h-2.5 w-2.5 text-red-300" aria-hidden />
              </div>
              <div className="truncate text-[10px] text-neutral-300">Working on: {t.goal}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-line px-4 py-3">
        <div className="text-xs text-muted">
          Your session <span className="ml-1 font-semibold tabular-nums text-ink">0:47:18</span>
        </div>
        <span className="rounded-md bg-danger px-3 py-1.5 text-xs font-semibold text-white">End session</span>
      </div>
    </div>
  );
}

function FocusPreview() {
  const days = [
    ["Mon", 3.2],
    ["Tue", 4.1],
    ["Wed", 2.4],
    ["Thu", 5.0],
    ["Fri", 3.6],
    ["Sat", 1.2],
    ["Today", 2.8],
  ] as const;
  return (
    <div className="card p-6 shadow-pop" role="img" aria-label="Preview of weekly focus hours: 22 hours this week, 9-day streak">
      <div className="grid grid-cols-3 gap-3">
        {[
          ["This week", "22h 18m"],
          ["Streak", "9 days"],
          ["All time", "214h"],
        ].map(([l, v]) => (
          <div key={l} className="rounded-md bg-surface-2 px-3 py-3">
            <div className="text-xs text-muted">{l}</div>
            <div className="mt-0.5 text-lg font-semibold tabular-nums text-ink">{v}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 text-sm font-semibold text-ink">Your focus, last 7 days</div>
      <div className="mt-4 flex h-36 items-end gap-3 border-b border-line">
        {days.map(([d, h], i) => (
          <div key={d} className="flex h-full flex-1 flex-col items-center justify-end">
            <div className={`w-full max-w-8 rounded-t ${i === days.length - 1 ? "bg-brand" : "bg-brand/45"}`} style={{ height: `${(h / 5) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-3">
        {days.map(([d], i) => (
          <span key={d} className={`flex-1 text-center text-[11px] ${i === days.length - 1 ? "font-semibold text-ink" : "text-muted"}`}>
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}

function MastermindPreview() {
  const groups = [
    { title: "B2B SaaS: $10k to $100k MRR", host: "David Okafor", color: "#7A6A4F", price: "$149 / month", seats: "3 of 10 seats left" },
    { title: "First-time founders, pre-seed", host: "Sarah Chen", color: "#5B6B95", price: "$390 one-time", seats: "Starts Jan 13" },
    { title: "Fintech founders in Canada", host: "Marcus Lee", color: "#4F6D7A", price: "$99 / month", seats: "5 of 8 seats left" },
  ];
  return (
    <ul className="space-y-3" aria-label="Example masterminds">
      {groups.map((g) => (
        <li key={g.title} className="card flex items-center gap-4 p-4">
          <Avatar name={g.host} color={g.color} size={44} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold text-ink">{g.title}</div>
            <div className="text-sm text-muted">Led by {g.host}</div>
          </div>
          <div className="hidden text-right sm:block">
            <div className="text-sm font-semibold text-ink">{g.price}</div>
            <div className="flex items-center justify-end gap-1 text-xs text-muted">
              <CalendarDays className="h-3 w-3" aria-hidden />
              {g.seats}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
