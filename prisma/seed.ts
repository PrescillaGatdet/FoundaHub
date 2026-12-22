// Demo data for the whole platform.
//
// Every one of the eight systems gets enough rows that its surface renders
// something real: Q&A, advisors, groups, events, blog, training, companies
// (portfolio + jobs), partners, and funding.
//
// The seed is destructive and idempotent — it clears everything first, in
// foreign-key order, then rebuilds.

import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

// Every seeded person gets a local sign-in with this password so the app can be
// tried as any of them. Only ever against a local Supabase (see seedAuthUsers).
const DEMO_PASSWORD = "founda-demo";

// Fixed reference point so seeded content keeps a stable shape relative to
// "now" without every run producing different dates.
const NOW = new Date();
const days = (n: number) => new Date(NOW.getTime() + n * 86_400_000);

async function reset() {
  // Children before parents. Cascades cover most of this, but being explicit
  // means the seed does not depend on cascade rules staying put.
  await prisma.introRequest.deleteMany();
  await prisma.cofounderProfile.deleteMany();
  await prisma.follow.deleteMany();
  await prisma.upload.deleteMany();
  await prisma.feedComment.deleteMany();
  await prisma.feedReaction.deleteMany();
  await prisma.feedPost.deleteMany();
  await prisma.workSignal.deleteMany();
  await prisma.workSession.deleteMany();
  await prisma.workRoom.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.membershipApplication.deleteMany();
  await prisma.membershipSubscription.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();

  await prisma.offerClaim.deleteMany();
  await prisma.partnerOffer.deleteMany();

  await prisma.investment.deleteMany();
  await prisma.fundingApplication.deleteMany();
  await prisma.fundingSource.deleteMany();

  await prisma.jobApplication.deleteMany();
  await prisma.job.deleteMany();
  await prisma.company.deleteMany();

  await prisma.lessonProgress.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.cohort.deleteMany();
  await prisma.lesson.deleteMany();
  await prisma.course.deleteMany();

  await prisma.postTag.deleteMany();
  await prisma.post.deleteMany();

  await prisma.groupComment.deleteMany();
  await prisma.groupPost.deleteMany();
  await prisma.groupMembership.deleteMany();
  await prisma.groupTag.deleteMany();
  await prisma.group.deleteMany();

  await prisma.eventRsvp.deleteMany();
  await prisma.event.deleteMany();
  await prisma.partner.deleteMany();

  await prisma.review.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.availabilitySlot.deleteMany();
  await prisma.offering.deleteMany();
  await prisma.advisorTag.deleteMany();
  await prisma.advisorProfile.deleteMany();

  await prisma.bookmark.deleteMany();
  await prisma.vote.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.answer.deleteMany();
  await prisma.questionTag.deleteMany();
  await prisma.question.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.user.deleteMany();
}

async function main() {
  await reset();

  // -------------------------------------------------------------------------
  // Users
  //
  // Advisors are Users, not a separate model — the same identity answers
  // questions, owns a group, and receives payouts.
  // -------------------------------------------------------------------------

  const you = await prisma.user.create({
    data: {
      id: "demo-user",
      slug: "alex-morgan",
      email: "alex@founda.local",
      name: "Alex Morgan",
      role: "Founder",
      headline: "Founder, Tallyroom · scheduling for clinics",
      bio: "Building scheduling software for physiotherapy and dental clinics. Previously product at a health-tech startup. Here to learn from founders a few steps ahead.",
      company: "Tallyroom",
      location: "Toronto, ON",
      color: "#4F6D7A",
      timezone: "America/Toronto",
    },
  });

  const person = (data: {
    slug: string; name: string; role: string; headline: string; bio: string;
    company?: string; location: string; color: string; timezone: string; isStaff?: boolean;
  }) => prisma.user.create({ data: { ...data, email: `${data.slug.split("-")[0]}@founda.local` } });

  const maya = await person({ slug: "maya-okonkwo", name: "Maya Okonkwo", role: "Founder", headline: "Co-founder & CEO, Routeworks", bio: "Building routing software for mid-size freight carriers. Pre-seed, six customers, hiring our second engineer.", company: "Routeworks", location: "Calgary, AB", color: "#3F6F73", timezone: "America/Edmonton" });
  const devon = await person({ slug: "devon-park", name: "Devon Park", role: "Operator", headline: "Head of Operations, Ledgerly", bio: "I run the unglamorous half of startups: hiring, billing, support, and the spreadsheet that holds it all together.", company: "Ledgerly", location: "Vancouver, BC", color: "#7A6A4F", timezone: "America/Vancouver" });
  const priya = await person({ slug: "priya-nair", name: "Priya Nair", role: "Investor", headline: "Angel investor · 20+ pre-seed cheques", bio: "I write $25–100k pre-seed cheques into software companies and answer email within a week.", location: "Seattle, WA", color: "#4F7A64", timezone: "America/Los_Angeles" });
  const sam = await person({ slug: "sam-whitfield", name: "Sam Whitfield", role: "Founder", headline: "Solo founder · three small SaaS products", bio: "One person, three products, $14k MRR combined, no employees yet.", location: "Austin, TX", color: "#8A5A44", timezone: "America/Chicago" });
  const lena = await person({ slug: "lena-vogt", name: "Lena Vogt", role: "Founder", headline: "Founder, Brightloop · former product designer", bio: "Designer who learned to ship. Now building onboarding tools and teaching other non-engineers to launch.", company: "Brightloop", location: "Montréal, QC", color: "#6B5B95", timezone: "America/Toronto" });

  // Advisors — mentors (free offerings) and expert consultants (paid).
  const sarah = await person({ slug: "sarah-chen", name: "Sarah Chen", role: "Mentor", headline: "Product advisor · former payments product lead", bio: "Spent eight years scaling a payments product from zero to millions of users. Now advise early teams on pricing and product.", location: "San Francisco, CA", color: "#5B6B95", timezone: "America/Los_Angeles" });
  const marcus = await person({ slug: "marcus-lee", name: "Marcus Lee", role: "Investor", headline: "Founder & angel investor", bio: "Raised three rounds as a founder; now write pre-seed cheques into B2B software.", location: "New York, NY", color: "#4F6D7A", timezone: "America/New_York" });
  const aisha = await person({ slug: "aisha-khan", name: "Aisha Khan", role: "Mentor", headline: "Staff engineer · production AI systems", bio: "Builds AI systems that survive contact with real users. Happy to review architecture before you over-build it.", location: "Waterloo, ON", color: "#3F6F73", timezone: "America/Toronto" });
  const tom = await person({ slug: "tom-rivera", name: "Tom Rivera", role: "Operator", headline: "Growth lead · two startups to 10k users", bio: "Channels, funnels, and cold email that actually gets replies.", location: "Chicago, IL", color: "#7A4F5C", timezone: "America/Chicago" });
  const nadia = await person({ slug: "nadia-petrov", name: "Nadia Petrov", role: "Mentor", headline: "Design partner for early-stage startups", bio: "Designs first versions that do not look like first versions.", location: "Ottawa, ON", color: "#6B5B95", timezone: "America/Toronto" });
  const david = await person({ slug: "david-okafor", name: "David Okafor", role: "Founder", headline: "Two-time founder · built teams from 2 to 60", bio: "Honest advice on when, and who, to hire.", location: "Toronto, ON", color: "#7A6A4F", timezone: "America/Toronto" });

  const staff = await person({ slug: "founda-team", name: "Founda Team", role: "Operator", headline: "The team behind Founda", bio: "Programs, partnerships, events and the fund.", location: "Toronto, ON", color: "#0E6B5C", timezone: "America/Toronto", isStaff: true });

  // -------------------------------------------------------------------------
  // Tags — shared across questions, posts, groups, and advisor expertise
  // -------------------------------------------------------------------------

  const tag = (name: string, slug: string, kind: string, color: string) =>
    prisma.tag.create({ data: { name, slug, kind, color } });

  const claudeCode = await tag("Claude Code", "claude-code", "tool", "#d97706");
  const gemini = await tag("Gemini", "gemini", "tool", "#2563eb");
  const cursor = await tag("Cursor", "cursor", "tool", "#0891b2");
  const noCode = await tag("No-Code", "no-code", "tool", "#7c3aed");
  const aiStrategy = await tag("AI Strategy", "ai-strategy", "topic", "#6366f1");
  const funding = await tag("Funding", "funding", "topic", "#10b981");
  const hiring = await tag("Hiring", "hiring", "topic", "#f59e0b");
  const growth = await tag("Growth", "growth", "topic", "#ec4899");
  const product = await tag("Product", "product", "topic", "#0ea5e9");
  const logistics = await tag("Logistics", "logistics", "industry", "#64748b");
  const fintech = await tag("Fintech", "fintech", "industry", "#059669");

  // -------------------------------------------------------------------------
  // Q&A
  // -------------------------------------------------------------------------

  type QuestionSeed = {
    title: string;
    body: string;
    author: { id: string };
    tags: { id: string }[];
    votes: number;
    views: number;
    answers: { body: string; author: { id: string }; votes: number; accepted?: boolean }[];
  };

  const questions: QuestionSeed[] = [
    {
      title: "How do I stop Claude Code from rewriting files I didn't ask it to touch?",
      body: "I ask for a small change and it refactors three other files. How do experienced people scope it so it only edits what I want?",
      author: maya,
      tags: [claudeCode, aiStrategy],
      votes: 14,
      views: 212,
      answers: [
        {
          body: "Be explicit about scope in the prompt: name the exact file and function, and say 'do not modify any other files.' A CLAUDE.md with conventions helps a lot too — it stops it from guessing.",
          author: sam,
          votes: 9,
          accepted: true,
        },
        {
          body: "Work in small commits. Ask it to make one change, review the diff, commit, then continue. Easy to revert when it overreaches.",
          author: devon,
          votes: 5,
        },
      ],
    },
    {
      title: "Gemini vs Claude for analyzing a 100-page investor data room — which, and how?",
      body: "I have a pile of PDFs from due diligence and want summaries + risk flags. Which model handles long docs best and what's the workflow?",
      author: lena,
      tags: [gemini, aiStrategy],
      votes: 11,
      views: 178,
      answers: [
        {
          body: "Both handle long context now. I split by document, ask for a structured summary (thesis / risks / numbers), then a final pass that compares across docs. Consistent prompt template is what makes it usable.",
          author: priya,
          votes: 7,
          accepted: true,
        },
      ],
    },
    {
      title: "First non-technical hire for an AI startup — who, and when?",
      body: "Two technical co-founders, early traction. Do we hire a generalist operator, a salesperson, or a designer first?",
      author: sam,
      tags: [hiring],
      votes: 9,
      views: 140,
      answers: [
        {
          body: "Hire the bottleneck. If you can build but can't get meetings, that's sales/GTM. If users churn on confusion, that's product/design. Don't hire a title, hire the thing that's blocking growth.",
          author: devon,
          votes: 8,
          accepted: true,
        },
        {
          body: "A great generalist operator buys you the most time at this stage. They'll cover ops, hiring, and customer support until you know what to specialize.",
          author: maya,
          votes: 3,
        },
      ],
    },
    {
      title: "We have an AI demo but no revenue. Too early for pre-seed?",
      body: "Slick demo, ~200 waitlist signups, zero paying users. Is it worth talking to investors now or should we wait for revenue?",
      author: maya,
      tags: [funding],
      votes: 17,
      views: 301,
      answers: [
        {
          body: "Pre-seed is bought on team + insight + early pull, not revenue. 200 signups is a signal — but go talk to 20 of them and turn 3 into paid pilots. Walking in with 'here's what they pay for' beats a waitlist every time.",
          author: priya,
          votes: 12,
          accepted: true,
        },
      ],
    },
    {
      title: "Cheapest reliable no-code stack to ship an AI MVP this weekend?",
      body: "Want to test an idea fast. Needs auth, a database, and one LLM feature. What do you reach for?",
      author: lena,
      tags: [noCode, cursor, product],
      votes: 8,
      views: 122,
      answers: [
        {
          body: "Honestly, a Next.js starter + Claude Code gets you further than pure no-code now, and you own the code. But if you want zero code: a form tool + Airtable + a workflow runner calling the LLM API.",
          author: sam,
          votes: 6,
        },
      ],
    },
    {
      title: "How do you keep AI/API costs from blowing up as usage grows?",
      body: "Costs are creeping. What actually moves the needle — caching, smaller models, prompt trimming?",
      author: devon,
      tags: [aiStrategy],
      votes: 10,
      views: 154,
      answers: [
        {
          body: "Biggest wins in order: cache repeated calls, route easy requests to a smaller/cheaper model, and trim context you're sending out of habit. Measure cost per request before optimizing — you'll be surprised what's expensive.",
          author: priya,
          votes: 5,
          accepted: true,
        },
      ],
    },
    {
      title: "Cold email to a potential mentor without it sounding like a pitch?",
      body: "Want to reach out to people way more experienced than me. How do I make it short and not annoying?",
      author: maya,
      tags: [growth],
      votes: 6,
      views: 98,
      answers: [
        {
          body: "Three sentences: who you are, the one specific thing you admire or learned from them, and one small, easy ask. No attachments, no calendar link in the first email. Make it trivially easy to reply 'yes'.",
          author: devon,
          votes: 4,
        },
      ],
    },
    {
      title: "Best way to validate an AI feature before spending weeks building it?",
      body: "I keep building things nobody uses. How do I test demand for an AI feature cheaply first?",
      author: sam,
      tags: [product, aiStrategy],
      votes: 13,
      views: 187,
      answers: [
        {
          body: "Fake the backend. Build the UI and run the 'AI' manually (or with a quick script) for your first 10 users. If they come back and use it, then automate. Demand first, engineering second.",
          author: lena,
          votes: 9,
          accepted: true,
        },
      ],
    },
    {
      // Authored by the demo account so the accept-answer path — author-only —
      // is reachable while clicking around.
      title: "How do you decide what to build next when everything feels urgent?",
      body: "Three customers want three different things, and I keep switching. How do more experienced founders pick?",
      author: you,
      tags: [product],
      votes: 5,
      views: 71,
      answers: [
        {
          body: "Pick the thing that, if it worked, would make the other two irrelevant. Usually that is not the loudest request — it is the one underneath all three.",
          author: sarah,
          votes: 4,
        },
        {
          body: "Write down what each customer would pay more for, in dollars. The list reorders itself.",
          author: devon,
          votes: 2,
        },
      ],
    },
    {
      title: "Do I need a SOC 2 report before enterprise pilots?",
      body: "A mid-size customer asked for our security documentation. We're three people. What's the minimum that unblocks the deal?",
      author: devon,
      tags: [growth, fintech],
      votes: 7,
      views: 133,
      answers: [
        {
          body: "For a pilot, usually not — a security questionnaire, a one-page policy doc, and a commitment to SOC 2 by a date will clear most procurement teams. Start the audit when a deal actually depends on it, not before.",
          author: sarah,
          votes: 6,
          accepted: true,
        },
      ],
    },
    {
      title: "How much equity for a first engineering hire at pre-seed?",
      body: "Not a co-founder, joining after the pre-seed. What's a normal range and how should vesting work?",
      author: lena,
      tags: [hiring, funding],
      votes: 12,
      views: 205,
      answers: [
        {
          body: "Typically 0.5–2% for the first non-founding engineer, four-year vest with a one-year cliff. The range moves on salary: below-market cash pushes it up. Put it in writing before they start, not after.",
          author: david,
          votes: 10,
          accepted: true,
        },
        {
          body: "Also decide your option pool at the same time. If you grant ad hoc you'll dilute yourself unevenly and it gets awkward at the seed round.",
          author: marcus,
          votes: 4,
        },
      ],
    },
  ];

  const createdQuestions = [];
  for (const q of questions) {
    createdQuestions.push(
      await prisma.question.create({
        data: {
          title: q.title,
          body: q.body,
          votes: q.votes,
          views: q.views,
          status: q.answers.some((a) => a.accepted) ? "answered" : "open",
          authorId: q.author.id,
          tags: { create: q.tags.map((t) => ({ tagId: t.id })) },
          answers: {
            create: q.answers.map((a) => ({
              body: a.body,
              votes: a.votes,
              accepted: a.accepted ?? false,
              authorId: a.author.id,
            })),
          },
        },
        include: { answers: true },
      }),
    );
  }

  // Point each answered question at its accepted answer.
  for (const q of createdQuestions) {
    const accepted = q.answers.find((a) => a.accepted);
    if (accepted) {
      await prisma.question.update({
        where: { id: q.id },
        data: { acceptedAnswerId: accepted.id },
      });
    }
  }

  // A couple of comments so the thread view has something below the fold.
  await prisma.comment.create({
    data: {
      body: "This matched my experience exactly — the CLAUDE.md part especially.",
      authorId: lena.id,
      questionId: createdQuestions[0].id,
    },
  });
  await prisma.comment.create({
    data: {
      body: "Worth adding: ask for the diff before it writes anything.",
      authorId: devon.id,
      answerId: createdQuestions[0].answers[0].id,
    },
  });

  // -------------------------------------------------------------------------
  // Advisors — one system, two price points
  // -------------------------------------------------------------------------

  type AdvisorSeed = {
    user: { id: string };
    headline: string;
    bio: string;
    company: string | null;
    yearsExperience: number;
    timezone: string;
    ratingAvg: number;
    reviewCount: number;
    expertise: { id: string }[];
    offerings: {
      title: string;
      description: string;
      kind: string;
      durationMin: number;
      priceCents: number;
      minTier?: string; // defaults to "access" in the schema
    }[];
  };

  const advisorSeeds: AdvisorSeed[] = [
    {
      user: sarah,
      headline: "ex-Stripe Product Lead · pricing and positioning",
      bio: "I spent six years on payments products used by millions of businesses. I'm most useful to founders who have something working but can't explain why anyone should pay for it.",
      company: "Stripe (formerly)",
      yearsExperience: 12,
      timezone: "America/Los_Angeles",
      ratingAvg: 4.9,
      reviewCount: 2,
      expertise: [product, growth],
      offerings: [
        { title: "Intro call", description: "Tell me what you're building and where you're stuck. No prep needed.", kind: "intro_call", durationMin: 30, priceCents: 0 },
        { title: "Pricing teardown", description: "Send your pricing page ahead of time. We rebuild it together, with the reasoning written down so you can defend it later.", kind: "session", durationMin: 60, priceCents: 30000 },
      ],
    },
    {
      user: marcus,
      headline: "Angel investor · pre-seed fundraising",
      bio: "Raised three rounds as a founder, now on the other side of the table. I will tear your deck apart, kindly, and tell you what an investor actually hears.",
      company: null,
      yearsExperience: 15,
      timezone: "America/New_York",
      ratingAvg: 4.8,
      reviewCount: 1,
      expertise: [funding],
      offerings: [
        { title: "First call — free", description: "Fifteen minutes on whether you're ready to raise. Honest answer, including 'not yet'.", kind: "intro_call", durationMin: 15, priceCents: 0 },
        { title: "Deck review", description: "Async written teardown of your deck, slide by slide, within three business days.", kind: "async_review", durationMin: 0, priceCents: 25000 },
      ],
    },
    {
      user: aisha,
      headline: "Staff Engineer, ex-Google · production LLM systems",
      bio: "I help teams get from 'works in the demo' to 'works on Tuesday at 3pm under load'. Evals, retries, cost control, and knowing when the model is the wrong tool.",
      company: "Google (formerly)",
      yearsExperience: 10,
      timezone: "Europe/London",
      ratingAvg: 5,
      reviewCount: 1,
      expertise: [aiStrategy, claudeCode],
      offerings: [
        { title: "Architecture review", description: "Bring your LLM pipeline. We find the parts that will break first.", kind: "session", durationMin: 60, priceCents: 40000 },
        { title: "Office hours", description: "Free half hour, first-come. Good for a specific technical question.", kind: "intro_call", durationMin: 30, priceCents: 0, minTier: "pro" },
      ],
    },
    {
      user: tom,
      headline: "Growth lead · channels and cold outreach",
      bio: "Took two startups from no users to their first ten thousand. I care about the two channels that will work for you, not the twenty that won't.",
      company: null,
      yearsExperience: 8,
      timezone: "America/Mexico_City",
      ratingAvg: 4.6,
      reviewCount: 0,
      expertise: [growth],
      offerings: [
        { title: "Intro call", description: "Where your users actually are, and what it will cost to reach them.", kind: "intro_call", durationMin: 30, priceCents: 0 },
        { title: "Channel sprint", description: "Two sessions a week apart: pick a channel, run the test, review the numbers.", kind: "session", durationMin: 60, priceCents: 45000 },
      ],
    },
    {
      user: nadia,
      headline: "Design partner · brand and UX for non-designers",
      bio: "Your product does not need to be beautiful. It needs to look like it was made on purpose. I help founders clear that bar fast.",
      company: null,
      yearsExperience: 9,
      timezone: "Europe/Lisbon",
      ratingAvg: 4.9,
      reviewCount: 0,
      expertise: [product, noCode],
      offerings: [
        { title: "Intro call", description: "Show me your product. I'll tell you the three things costing you credibility.", kind: "intro_call", durationMin: 30, priceCents: 0 },
      ],
    },
    {
      user: david,
      headline: "2x founder · hiring and team building",
      bio: "Built and ran teams from two people to sixty. I'm best on the hires you're avoiding and the ones you're about to make too early.",
      company: null,
      yearsExperience: 14,
      timezone: "America/Toronto",
      ratingAvg: 4.7,
      reviewCount: 0,
      expertise: [hiring],
      offerings: [
        { title: "Intro call", description: "Talk through your next hire before you write the job post.", kind: "intro_call", durationMin: 30, priceCents: 0 },
        { title: "Hiring plan review", description: "Your next four hires, sequenced, with comp ranges and a scorecard for each.", kind: "session", durationMin: 60, priceCents: 35000 },
      ],
    },
  ];

  const advisorsByUser = new Map<string, { id: string; offeringIds: string[] }>();

  for (const a of advisorSeeds) {
    const profile = await prisma.advisorProfile.create({
      data: {
        userId: a.user.id,
        headline: a.headline,
        bio: a.bio,
        company: a.company,
        yearsExperience: a.yearsExperience,
        timezone: a.timezone,
        ratingAvg: a.ratingAvg,
        reviewCount: a.reviewCount,
        expertise: { create: a.expertise.map((t) => ({ tagId: t.id })) },
        offerings: { create: a.offerings },
      },
      include: { offerings: true },
    });

    // Two weeks of bookable slots, weekdays only, two a day. Hours are fixed
    // in UTC (12:00 and 3:00 PM Toronto in winter) so the seed doesn't depend
    // on the machine's time zone; each member sees them in their own.
    for (let d = 1; d <= 14; d++) {
      for (const utcHour of [17, 20]) {
        const start = days(d);
        start.setUTCHours(utcHour, 0, 0, 0);
        if (start.getUTCDay() === 0 || start.getUTCDay() === 6) continue;
        await prisma.availabilitySlot.create({
          data: {
            advisorId: profile.id,
            startsAt: start,
            endsAt: new Date(start.getTime() + 30 * 60_000),
          },
        });
      }
    }

    advisorsByUser.set(a.user.id, {
      id: profile.id,
      offeringIds: profile.offerings.map((o) => o.id),
    });
  }

  // One completed booking with a review, one upcoming — so the profile and the
  // "my bookings" surfaces both have a state to render.
  const sarahAdvisor = advisorsByUser.get(sarah.id)!;
  const completed = await prisma.booking.create({
    data: {
      offeringId: sarahAdvisor.offeringIds[0],
      advisorId: sarahAdvisor.id,
      menteeId: maya.id,
      startsAt: days(-9),
      status: "completed",
      menteeNote: "Wanted a sanity check on our pricing page before launch.",
    },
  });
  await prisma.review.create({
    data: {
      bookingId: completed.id,
      advisorId: sarahAdvisor.id,
      authorId: maya.id,
      rating: 5,
      body: "Thirty minutes and I rewrote our whole pricing page the same night. She asked the one question I'd been avoiding.",
    },
  });

  const marcusAdvisor = advisorsByUser.get(marcus.id)!;
  const marcusReviewed = await prisma.booking.create({
    data: {
      offeringId: marcusAdvisor.offeringIds[0],
      advisorId: marcusAdvisor.id,
      menteeId: sam.id,
      startsAt: days(-4),
      status: "completed",
    },
  });
  await prisma.review.create({
    data: {
      bookingId: marcusReviewed.id,
      advisorId: marcusAdvisor.id,
      authorId: sam.id,
      rating: 5,
      body: "Told me I wasn't ready to raise and exactly what would change that. Saved me two months of bad meetings.",
    },
  });

  const aishaAdvisor = advisorsByUser.get(aisha.id)!;
  const aishaReviewed = await prisma.booking.create({
    data: {
      offeringId: aishaAdvisor.offeringIds[1],
      advisorId: aishaAdvisor.id,
      menteeId: lena.id,
      startsAt: days(-2),
      status: "completed",
    },
  });
  await prisma.review.create({
    data: {
      bookingId: aishaReviewed.id,
      advisorId: aishaAdvisor.id,
      authorId: lena.id,
      rating: 5,
      body: "Found the retry bug that had been costing us money for a month.",
    },
  });

  // Completed and unreviewed, on the demo account, so the review form on
  // /bookings is reachable without having to fake a session first.
  const tomAdvisor = advisorsByUser.get(tom.id)!;
  await prisma.booking.create({
    data: {
      offeringId: tomAdvisor.offeringIds[0],
      advisorId: tomAdvisor.id,
      menteeId: you.id,
      startsAt: days(-6),
      status: "completed",
      menteeNote: "Trying to work out which channel to test first.",
      // Booked last month, so it doesn't count against this month's allowance.
      createdAt: days(-35),
    },
  });

  // Upcoming, on the demo account, so /mentors and /bookings show a confirmed
  // session. Booked last month, so this month's allowance is still free to try
  // the booking flow end to end.
  const davidAdvisor = advisorsByUser.get(david.id)!;
  const upcomingSlot = await prisma.availabilitySlot.findFirst({
    where: { advisorId: davidAdvisor.id, booking: null },
    orderBy: { startsAt: "asc" },
  });
  await prisma.booking.create({
    data: {
      offeringId: davidAdvisor.offeringIds[0],
      advisorId: davidAdvisor.id,
      menteeId: you.id,
      slotId: upcomingSlot?.id,
      startsAt: upcomingSlot?.startsAt ?? days(3),
      status: "confirmed",
      meetingUrl: "https://meet.example.com/demo-session",
      menteeNote: "Planning our first two engineering hires.",
      createdAt: days(-35),
    },
  });

  // A request waiting on Sarah, so the mentor side of /bookings has something
  // to confirm or decline out of the box.
  const sarahSlot = await prisma.availabilitySlot.findFirst({
    where: { advisorId: sarahAdvisor.id, booking: null, startsAt: { gt: days(2) } },
    orderBy: { startsAt: "asc" },
  });
  if (sarahSlot) {
    await prisma.booking.create({
      data: {
        offeringId: sarahAdvisor.offeringIds[0],
        advisorId: sarahAdvisor.id,
        menteeId: sam.id,
        slotId: sarahSlot.id,
        startsAt: sarahSlot.startsAt,
        status: "requested",
        menteeNote: "Our annual plan isn't selling. Want a second opinion on the pricing page before we change it.",
      },
    });
  }

  // -------------------------------------------------------------------------
  // Partners — needed before events, since events can be partner-hosted
  // -------------------------------------------------------------------------

  const googlePartner = await prisma.partner.create({
    data: { slug: "google-devrel", name: "Google for Startups", blurb: "Cloud credits, technical workshops, and the Gemini team answering questions directly.", websiteUrl: "https://startup.google.com", logoEmoji: "🔷", color: "#2563eb", tier: "platinum" },
  });
  const anthropicPartner = await prisma.partner.create({
    data: { slug: "anthropic", name: "Anthropic", blurb: "API credits and hands-on sessions on building with Claude in production.", websiteUrl: "https://anthropic.com", logoEmoji: "🅰️", color: "#d97706", tier: "platinum" },
  });
  const awsPartner = await prisma.partner.create({
    data: { slug: "aws-activate", name: "AWS Activate", blurb: "Infrastructure credits and architecture reviews for early-stage companies.", websiteUrl: "https://aws.amazon.com/activate", logoEmoji: "☁️", color: "#f59e0b", tier: "gold" },
  });
  const stripePartner = await prisma.partner.create({
    data: { slug: "stripe-atlas", name: "Stripe Atlas", blurb: "Incorporation, banking, and fee waivers for founders getting started.", websiteUrl: "https://stripe.com/atlas", logoEmoji: "💳", color: "#6366f1", tier: "gold" },
  });

  await prisma.partnerOffer.createMany({
    data: [
      { partnerId: googlePartner.id, title: "$5,000 in Google Cloud credits", description: "Two years of credits for eligible pre-seed and seed companies, plus access to the Startups technical team.", kind: "credits", valueBlurb: "$5,000 in cloud credits", eligibility: "Incorporated, less than $5M raised, no prior Google Cloud credits.", isInternalFlow: true, endsAt: days(90) },
      { partnerId: anthropicPartner.id, title: "$1,000 in Claude API credits", description: "Credits for companies building on the Claude API, with a technical onboarding session.", kind: "credits", valueBlurb: "$1,000 in API credits", eligibility: "Building an AI product, pre-Series A, must have a working prototype.", isInternalFlow: true, endsAt: days(60) },
      { partnerId: awsPartner.id, title: "AWS Activate — Portfolio tier", description: "Up to $25,000 in AWS credits for companies in our portfolio or backed by a partner fund.", kind: "credits", valueBlurb: "Up to $25,000 in credits", eligibility: "Portfolio companies and referred startups only.", applyUrl: "https://aws.amazon.com/activate/portfolio-signup", isInternalFlow: false, endsAt: days(120) },
      { partnerId: stripePartner.id, title: "Waived incorporation fee", description: "Stripe Atlas incorporation with the setup fee waived for community members.", kind: "discount", valueBlurb: "$500 fee waived", eligibility: "Not yet incorporated, US entity.", applyUrl: "https://stripe.com/atlas", isInternalFlow: false },
      { partnerId: googlePartner.id, title: "Gemini office hours", description: "Monthly 1:1 slots with a Google DevRel engineer for technical questions.", kind: "program", valueBlurb: "Monthly 1:1 access", eligibility: "Open to all members.", isInternalFlow: true },
    ],
  });

  const creditOffer = await prisma.partnerOffer.findFirstOrThrow({
    where: { title: { contains: "Claude API credits" } },
  });
  await prisma.offerClaim.create({
    data: { offerId: creditOffer.id, userId: maya.id, status: "approved", note: "Routing engine, ~40k requests/month." },
  });
  await prisma.offerClaim.create({
    data: { offerId: creditOffer.id, userId: sam.id, status: "requested", note: "Three small products, all calling the API." },
  });

  // -------------------------------------------------------------------------
  // Events
  // -------------------------------------------------------------------------

  const eventSeeds = [
    { slug: "claude-code-for-founders", title: "Claude Code for Founders: Live Build", description: "Watch a non-technical founder ship a real feature with Claude Code, start to finish. Bring your questions.", type: "workshop", source: "first_party", organizerName: "Founda Team", partnerId: null, isOnline: true, location: "Online", startsAt: days(5), capacity: 200, going: 142 },
    { slug: "ama-raising-first-500k", title: "AMA: Raising Your First $500k", description: "Open Q&A with angel investor Marcus Lee on pre-seed fundraising for AI startups.", type: "ama", source: "first_party", organizerName: "Marcus Lee", partnerId: null, isOnline: true, location: "Online", startsAt: days(9), capacity: 300, going: 211 },
    { slug: "gemini-for-product-teams", title: "Gemini for Product Teams", description: "Google DevRel walks through Gemini features founders can use today — design, docs, and data.", type: "workshop", source: "partner", organizerName: "Google for Startups", partnerId: googlePartner.id, isOnline: true, location: "Online", startsAt: days(14), capacity: 500, going: 318 },
    { slug: "pitch-night-ai-startups", title: "Pitch Night: AI Startups", description: "Five founders pitch live to a panel of investors. Apply to pitch or come to learn.", type: "pitch_night", source: "first_party", organizerName: "Founda Team", partnerId: null, isOnline: false, location: "Toronto + Online", startsAt: days(20), capacity: 150, going: 96, minTier: "pro" },
    { slug: "building-on-claude-in-production", title: "Building on Claude in Production", description: "Anthropic engineers on evals, cost control, and what breaks at scale.", type: "workshop", source: "partner", organizerName: "Anthropic", partnerId: anthropicPartner.id, isOnline: true, location: "Online", startsAt: days(26), capacity: 400, going: 187 },
    { slug: "demo-day-fall-cohort", title: "Demo Day: Fall Cohort", description: "The fall founder cohort shows what they built. Networking after.", type: "demo_day", source: "first_party", organizerName: "Founda Team", partnerId: null, isOnline: true, location: "Online", startsAt: days(38), capacity: 1000, going: 540 },
    { slug: "founder-dinner-toronto", title: "Founder Dinner: Toronto", description: "Twelve founders, one long table, no slides. Hosted by the platform team for Elite members.", type: "founder_dinner", source: "first_party", organizerName: "Founda Team", partnerId: null, isOnline: false, location: "Toronto", startsAt: days(17), capacity: 12, going: 120, minTier: "elite" },
    { slug: "investor-readiness-workshop", title: "Investor Readiness Workshop", description: "A working session on the numbers investors ask for first: metrics, use of funds, and the data room. Bring your deck.", type: "workshop", source: "first_party", organizerName: "Marcus Lee", partnerId: null, isOnline: true, location: "Online", startsAt: days(11), capacity: 80, going: 180, minTier: "pro" },
    { slug: "startup-week-berlin", title: "Startup Week Berlin", description: "A week of founder events across the city. We're hosting the AI track on day three.", type: "startup_week", source: "external", organizerName: "Startup Week", partnerId: null, isOnline: false, location: "Berlin", startsAt: days(52), capacity: 2000, going: 0 },
  ];

  const attendees = [maya, devon, priya, sam, lena, tom, nadia, david];
  for (const e of eventSeeds) {
    const { going, ...data } = e;
    const event = await prisma.event.create({
      data: {
        ...data,
        externalUrl: e.source === "external" ? "https://startupweek.example.com" : null,
      },
    });

    // Real RSVP rows for a handful of members. `going` is only used to pick how
    // many demo attendees to write — there is no counter column any more.
    const count = Math.min(attendees.length, Math.ceil(going / 60));
    for (let i = 0; i < count; i++) {
      await prisma.eventRsvp.create({
        data: { eventId: event.id, userId: attendees[i].id, status: "going" },
      });
    }
  }

  // The demo account is going to the first event.
  const firstEvent = await prisma.event.findFirstOrThrow({ where: { slug: "claude-code-for-founders" } });
  await prisma.eventRsvp.create({
    data: { eventId: firstEvent.id, userId: you.id, status: "going" },
  });

  // -------------------------------------------------------------------------
  // Private Masterminds
  // -------------------------------------------------------------------------
  // Organisers set their own price (free, one-time or monthly, paid through
  // Stripe Connect) and whether members join directly or by request. One is
  // waiting for staff review so the admin queue has something in it.

  await prisma.user.updateMany({ where: { id: { in: [sarah.id, aisha.id, david.id] } }, data: { payoutsReady: true } });

  const fintechGroup = await prisma.group.create({
    data: {
      slug: "fintech-founders",
      title: "Fintech Founders Room",
      description:
        "Compliance, banking partners, and the parts of fintech nobody writes about. Two calls a month with founders who have shipped regulated products in Canada and the US, plus a private thread for the questions you can't ask in public.",
      industry: "Fintech",
      ownerId: sarah.id,
      priceCents: 4900,
      currency: "cad",
      billingPeriod: "monthly",
      joinMode: "request",
      memberLimit: 20,
      tags: { create: [{ tagId: fintech.id }, { tagId: logistics.id }] },
    },
  });

  const aiOpsGroup = await prisma.group.create({
    data: {
      slug: "llm-in-production",
      title: "LLMs in Production",
      description:
        "A working group for teams running language models under real load. Evals, incidents, cost and postmortems, shared privately. Free, but by request so the room stays at people actually shipping.",
      industry: "AI",
      ownerId: aisha.id,
      priceCents: 0,
      joinMode: "request",
      memberLimit: 40,
      tags: { create: [{ tagId: aiStrategy.id }, { tagId: claudeCode.id }] },
    },
  });

  const firstTimeGroup = await prisma.group.create({
    data: {
      slug: "first-time-founders",
      title: "First-Time Founders",
      description:
        "A peer group for people running a company for the first time. A weekly thread, a monthly call, no pitching and no gurus. Run by the Founda team and included with Founder Access.",
      industry: "General",
      ownerId: staff.id,
      minTier: "access",
      priceCents: 0,
      joinMode: "open",
      memberLimit: 200,
    },
  });

  const saasGroup = await prisma.group.create({
    data: {
      slug: "saas-founders-circle",
      title: "SaaS Founders Circle",
      description:
        "Pricing, churn, and the jump from founder-led sales to a repeatable motion. Each month one member's metrics get a candid teardown on a call, and everyone leaves with something to change that week.",
      industry: "SaaS",
      ownerId: sarah.id,
      priceCents: 7900,
      currency: "usd",
      billingPeriod: "monthly",
      joinMode: "open",
      memberLimit: 16,
      tags: { create: [{ tagId: growth.id }, { tagId: product.id }] },
    },
  });

  const executiveGroup = await prisma.group.create({
    data: {
      slug: "executive-founder-circle",
      title: "Executive Founder Circle",
      description:
        "Six sessions over twelve weeks for founders running teams of ten or more: hiring leaders, working with a board, and the decisions you can't talk through with your own team. Eight seats, by application.",
      industry: "General",
      ownerId: david.id,
      priceCents: 60000,
      currency: "cad",
      billingPeriod: "one_time",
      joinMode: "request",
      memberLimit: 8,
      status: "pending_review",
      tags: { create: [{ tagId: hiring.id }] },
    },
  });

  const memberships: { groupId: string; userId: string; role: string; status?: string; requestNote?: string; subscriptionRef?: string }[] = [
    { groupId: fintechGroup.id, userId: sarah.id, role: "owner" },
    { groupId: fintechGroup.id, userId: devon.id, role: "member", subscriptionRef: "seed" },
    { groupId: fintechGroup.id, userId: priya.id, role: "member", subscriptionRef: "seed" },
    {
      groupId: fintechGroup.id,
      userId: maya.id,
      role: "member",
      status: "requested",
      requestNote: "Routeworks handles freight payments for carriers and we're about to need a money transmitter licence in two provinces. Would love to learn from people who've done it.",
    },
    { groupId: aiOpsGroup.id, userId: aisha.id, role: "owner" },
    { groupId: aiOpsGroup.id, userId: sam.id, role: "member" },
    { groupId: aiOpsGroup.id, userId: maya.id, role: "member" },
    { groupId: firstTimeGroup.id, userId: staff.id, role: "owner" },
    { groupId: firstTimeGroup.id, userId: david.id, role: "moderator" },
    { groupId: firstTimeGroup.id, userId: lena.id, role: "member" },
    { groupId: firstTimeGroup.id, userId: maya.id, role: "member" },
    // The demo account is in a group its free plan doesn't cover, so the
    // plan gate is easy to see while clicking around.
    { groupId: firstTimeGroup.id, userId: you.id, role: "member" },
    { groupId: saasGroup.id, userId: sarah.id, role: "owner" },
    { groupId: executiveGroup.id, userId: david.id, role: "owner" },
  ];
  for (const m of memberships) await prisma.groupMembership.create({ data: m });
  for (const g of [fintechGroup, aiOpsGroup, firstTimeGroup, saasGroup, executiveGroup]) {
    const memberCount = await prisma.groupMembership.count({ where: { groupId: g.id, status: { in: ["active", "past_due"] } } });
    await prisma.group.update({ where: { id: g.id }, data: { memberCount } });
  }

  const groupPosts = [
    { groupId: aiOpsGroup.id, authorId: aisha.id, title: "Postmortem: our eval suite was lying to us", body: "We passed 94% on our internal evals for six weeks while support tickets climbed. The eval set was built from the same happy-path examples we designed the prompts against.\n\nWhat fixed it: sampling real failed conversations weekly and adding them to the set. Pass rate dropped to 61% overnight, which was the true number all along.", isPinned: true },
    { groupId: aiOpsGroup.id, authorId: sam.id, title: "Cheapest way to cut token spend 40%", body: "Caching the system prompt did most of it. Second biggest win was not sending the full conversation history on every turn — we summarize anything older than ten messages." },
    { groupId: fintechGroup.id, authorId: sarah.id, title: "Which banking partners will actually talk to a pre-seed company", body: "Short list, updated this month. Two of these will onboard you with a prototype and a cap table; the rest want revenue.", isPinned: true },
    { groupId: firstTimeGroup.id, authorId: david.id, title: "Weekly thread: what are you stuck on?", body: "Post the thing you've been avoiding. No advice unless it's asked for.", isPinned: true },
    { groupId: firstTimeGroup.id, authorId: lena.id, title: "I finally fired a customer", body: "They were 4% of revenue and about 40% of my week. Should have done it in March." },
  ];
  for (const p of groupPosts) {
    const post = await prisma.groupPost.create({ data: p });
    if (post.title?.startsWith("Postmortem")) {
      await prisma.groupComment.create({
        data: { postId: post.id, authorId: sam.id, body: "The 'built from the same examples' trap is so easy to fall into. We're rebuilding ours from support tickets now." },
      });
      await prisma.groupComment.create({
        data: { postId: post.id, authorId: maya.id, body: "How often do you re-sample? Weekly feels like a lot of manual review." },
      });
    }
  }

  // -------------------------------------------------------------------------
  // Blog
  // -------------------------------------------------------------------------

  // Two topics the blog needs that the shared list above doesn't have. Upsert,
  // so this section doesn't clash if another section adds the same tag.
  const legalTax = await prisma.tag.upsert({ where: { slug: "legal-tax" }, update: {}, create: { name: "Legal & Tax", slug: "legal-tax", kind: "topic" } });
  const sales = await prisma.tag.upsert({ where: { slug: "sales" }, update: {}, create: { name: "Sales", slug: "sales", kind: "topic" } });

  // Same rule as lib/markdown readingMinutes (230 words a minute).
  const minutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 230));
  // Unpublished posts get a placeholder slug; the real one is made on publish.
  const draftSlug = () => `draft-${crypto.randomUUID()}`;

  const posts: {
    slug: string;
    title: string;
    excerpt: string;
    body: string;
    authorId: string;
    viewCount: number;
    publishedAt: Date | null;
    submittedAt?: Date;
    reviewNote?: string;
    status: "published" | "in_review" | "draft";
    tags: { id: string }[];
  }[] = [
    {
      slug: "sred-for-first-time-claimants",
      title: "SR&ED for first-time claimants: what qualifies and what to keep",
      excerpt: "Canada's R&D tax credit can return a large share of what you spend on engineering salaries. Most early teams leave it on the table because they start documenting too late.",
      body: `If you are a Canadian-controlled private corporation (CCPC) paying people to build software, the Scientific Research and Experimental Development program is probably the largest source of non-dilutive money you will see before your seed round. It is also the one founders most often claim badly, or not at all.

This is the version we wish someone had handed us in year one.

## What you can get back

For a CCPC, the federal credit is **35% of qualifying spending**, and it is refundable: if you have no tax to pay, the government sends a cheque. Most provinces add their own credit on top. Ontario, Quebec and British Columbia all have one, and the combined return on eligible salaries can be well over 40 cents on the dollar.

The enhanced rate applies up to an annual expenditure limit that the federal government has raised in recent budgets. Check the current figure with your accountant rather than trusting a blog post, including this one.

## What qualifies

SR&ED is not "we built a product." CRA asks three questions about each project:

1. **Was there technological uncertainty?** Something a competent engineer could not solve by looking it up or applying standard practice.
2. **Did you investigate it systematically?** Hypotheses, experiments, results, and what you changed because of them.
3. **Did you advance your understanding?** Even a failed experiment counts if you learned something you did not know before.

Building a CRUD app on a standard framework does not qualify. Getting a routing algorithm to return in under 200 ms on 50,000 stops, when nothing published told you how, might.

## What to keep, starting this week

The claims that get cut in review are the ones reconstructed from memory eighteen months later. Keep these as you go:

- A short project log: the problem, what you tried, what happened. A dated page in your wiki or a pinned thread is enough.
- Commit messages and tickets that mention the experiment, not just the feature.
- Time records, even rough ones, showing who worked on the uncertain part and for how long.
- Test results and benchmarks, including the ones that failed.

## Mistakes we see every year

- **Claiming the whole engineering team at 100%.** Nobody spends every hour on uncertainty. Reviewers know this, and an honest 40% holds up better than an inflated 90%.
- **Missing the deadline.** You have 18 months from the end of your tax year to file the claim. Miss it and the money is gone.
- **Paying a consultant 25% of a small claim.** Contingency fees are normal, but for a first claim under about $50,000, a good accountant and your own notes are usually enough.
- **Forgetting contractors.** Arm's-length contractors in Canada can be partly claimed. Make sure their contracts let you show what they worked on.

## Where to start

Read CRA's eligibility guidance once, then open a document called "SR&ED log" and write today's entry. The habit is worth more than any template.`,
      authorId: staff.id,
      viewCount: 2410,
      publishedAt: days(-2),
      status: "published",
      tags: [funding, legalTax],
    },
    {
      slug: "delaware-or-canada-where-to-incorporate",
      title: "Delaware or Canada? Choosing where to incorporate",
      excerpt: "Canadian founders hear two opposite pieces of advice. Both are right for someone. Here is how to tell which one is right for you, and what it costs to change your mind later.",
      body: `Every Canadian founder eventually hears "just incorporate in Delaware, that's what investors want." Every Canadian accountant says the opposite. They are answering different questions.

## The case for a Canadian corporation

A Canadian-controlled private corporation, incorporated federally under the CBCA or in your province, gives you things a Delaware company cannot:

- **The enhanced SR&ED credit.** 35% back on qualifying R&D spending, refundable. For a small engineering team, that can be the difference between nine and fifteen months of runway.
- **The lifetime capital gains exemption.** If you sell qualifying shares in a Canadian small business, a large slice of the gain can be tax-free for each shareholder.
- **Simpler employee options.** Employees of a CCPC generally aren't taxed on their options until they sell the shares, not when they exercise.
- **Canadian grants and programs** that require a Canadian entity, such as IRAP.

Federal (CBCA) or provincial? Federal gives you name protection across the country and a little more credibility outside your province. It also requires that at least a quarter of your directors are resident Canadians. Provincial is slightly cheaper and fine if you will mostly operate in one province.

## The case for Delaware

- **Most US institutional investors expect it.** Their documents, lawyers and fund agreements assume a Delaware C-corp. Some will invest in a Canadian company; many prefer not to.
- **US customers and hires** sometimes find it easier, especially for stock options for US employees.
- **Well-understood corporate law.** Delaware's courts and case law are predictable, which investors like.

If you go this way, two US details matter early: founders usually file an 83(b) election within 30 days of receiving restricted stock, and Delaware franchise tax should be calculated using the assumed par value method, or the first bill can look alarming.

## The question that decides it

Ask yourself: **who will write your next two cheques?** If it is Canadian angels, a Canadian fund, IRAP and SR&ED, stay Canadian. If you are in a US accelerator or already talking to US seed funds, a Delaware parent may save you a painful conversation later.

## Changing your mind later

You don't have to get this right forever on day one. Many companies start as a Canadian corporation and "flip" to a Delaware parent when a US round requires it, usually with a share exchange that can be done on a tax-deferred basis.

It is not free. Budget legal and accounting fees in the tens of thousands of dollars, a few weeks of distraction, and the loss of CCPC benefits from that point on. That is a reasonable price to pay when a term sheet is on the table. It is an unreasonable price to pay on speculation.

## Our default advice

If you are a Canadian founding team, building in Canada, raising your first money from Canadian sources: incorporate in Canada, keep your cap table clean, and keep your options open. Talk to a startup lawyer for an hour before you file. Most will do the first call for free.`,
      authorId: staff.id,
      viewCount: 1975,
      publishedAt: days(-6),
      status: "published",
      tags: [legalTax, funding],
    },
    {
      slug: "pricing-your-first-b2b-contract",
      title: "Pricing your first B2B contract",
      excerpt: "Your first enterprise-ish customer is about to ask for a quote. The number matters less than the shape of the deal, and the shape is where most founders lose money.",
      body: `The first time a real company asks "what would this cost us?", most founders say a number that is too low, on terms that are too loose, and then live with both for two years.

I have been on both sides of this conversation many times. Here is what I tell founders the night before the call.

## Price the outcome, not your costs

Your hosting bill is irrelevant to the buyer. What matters is what the problem costs them today. If your product saves a clinic two hours of admin a day, that is roughly a quarter of a person's salary. A price that is 10 to 20% of the value you create is easy to justify to their finance team, and it is usually several times what founders were planning to ask.

Do the arithmetic out loud with the buyer. "You told me this takes about ten hours a week. At your team's cost, that's around $25,000 a year." Now your price has an anchor that isn't your own nerves.

## Pick a pricing unit they can predict

- **Per seat** works when every user gets value. It punishes you when one admin does the work for a whole team.
- **Per location, per truck, per account** works well in operational businesses. It grows as they grow.
- **Usage-based** is fair but hard for a buyer to budget. If you use it, add a committed minimum.

Choose the unit that rises with the value they get, and that their finance team can forecast.

## The shape of the deal

The number gets the attention. These terms make the money:

1. **Annual, paid up front.** Offer a monthly price and an annual price about 15 to 20% lower. Most will take the annual one, and the cash is worth more to you than the discount.
2. **A paid pilot, not a free one.** Charge something for 60 to 90 days, and agree in writing what success looks like and what the price becomes after.
3. **A design partner discount with an end date.** "40% off for the first year in exchange for a monthly feedback call and a case study" is a trade. "40% off" is a habit.
4. **A price increase clause.** Something like "renewal pricing may increase by up to 7% per year" saves you a hard conversation later.
5. **Your currency.** If you are Canadian selling to US customers, price in USD and say so. Don't absorb exchange rate risk you didn't plan for.

## When they push back

They will. Procurement's job is to ask for a discount. Before the call, decide your walk-away number and what you would want in return for going lower: a longer term, a case study, a reference call, payment up front. Never give a discount without getting something back.

## The quote itself

Send a one-page order form, not a slide. Product, unit, quantity, price, term, payment terms (net 30 is standard), renewal and the increase clause. The easier it is to sign, the sooner it gets signed.`,
      authorId: sarah.id,
      viewCount: 1630,
      publishedAt: days(-11),
      status: "published",
      tags: [sales, growth],
    },
    {
      slug: "hiring-your-first-engineer",
      title: "Hiring your first engineer when you can't match big-tech salaries",
      excerpt: "Your first engineering hire shapes the codebase and the culture. How to find them, what to offer in Toronto or Austin, and the mistakes I made twice.",
      body: `I have hired a first engineer at two companies. The first time I hired the most impressive person who would talk to me. The second time I hired the right one. This is what changed.

## Decide what you actually need

"A senior full-stack engineer" is not a job, it is a wish. Write down the next six months of work:

- What has to ship, and by when?
- Which parts are hard, and which are just a lot of work?
- Who will they ask when they are stuck? If the answer is "nobody", you need someone who has built a similar system before, not just someone talented.

A first engineer needs to be comfortable with ambiguity, own outcomes rather than tickets, and talk to customers without you in the room.

## Where good first engineers come from

Job boards are the worst source at this stage. In order of what worked for us:

1. **People you or your network have worked with.** Ask every advisor and investor for two names.
2. **Engineers at slightly later startups** (Series A, 20 to 60 people) who miss the early days.
3. **Contractors you've already worked with.** A paid two-week project is the best interview there is.
4. **Communities** where engineers show their work: open source, local meetups, member communities like this one.

## What to offer

You will not match a large company's salary. You don't need to, but you can't be far off. As rough 2026 numbers for a strong first engineer at a pre-seed or seed company:

- **Toronto or Vancouver:** CAD $130,000 to $170,000 base.
- **Austin or Chicago:** USD $140,000 to $180,000 base.
- **Equity:** typically 0.5% to 1.5% for the first engineer at pre-seed, less after a priced seed round. Four-year vesting with a one-year cliff is standard.

In Canada, if you are a CCPC, stock options are a stronger offer than candidates often realize, because tax is generally deferred until they sell. Explain it clearly. Most candidates have never had it explained.

## Hiring across the border

Canadian companies hiring in the US usually use an employer of record until they have a US entity. US companies hiring Canadians can do the same, or sponsor a work permit. Canada's Global Talent Stream processes many applications in about two weeks, which makes bringing someone to Canada faster than most founders expect.

## The interview that worked

- One conversation about something they built and are proud of. Ask why they made the trade-offs they made.
- One paid work trial on a real, small problem from your backlog. Pay a fair day rate.
- One conversation with a customer, or a recording of one, and ask what they would build next.

Skip puzzles. You are not hiring for puzzles.

## The mistake I made twice

Hiring for brilliance over ownership. The brilliant hire built an elegant system that nobody else could change. The owner shipped something plain that customers used the next week. At this stage, choose the owner.`,
      authorId: david.id,
      viewCount: 1288,
      publishedAt: days(-17),
      status: "published",
      tags: [hiring],
    },
    {
      slug: "what-pre-seed-investors-actually-read",
      title: "What pre-seed investors actually read on your deck",
      excerpt: "Ten slides, and most of them get a few seconds. Where the attention actually goes, from someone who reads a hundred decks a month.",
      body: `Most founders build a deck for a careful reader who does not exist. I read about a hundred decks a month as an angel. Here is where my attention actually goes.

## The first few seconds

I look at two things: the one-line description and the traction slide. If I can't tell what you do from the first sentence, I stop. If there is traction, I keep reading. Everything else is read only if those two survive.

A good one-liner names the customer and the job: "Routing software for freight carriers with 20 to 200 trucks." A bad one names a category: "An AI-powered logistics platform."

## What the market slide is for

It is not for proving the market is big. Every deck says the market is big. It is for proving *you know something specific* about this market that I don't. "Mid-size carriers still plan routes in spreadsheets because enterprise software needs a six-month implementation" tells me more than any number with a B after it.

## The slide people skip

Competition. Not because it doesn't matter, but because the standard 2x2 with your logo in the top right tells me nothing. Replace it with two sentences: what customers use today, and why they switch to you.

## What traction means before revenue

If you don't have revenue yet, show me the next best evidence:

- Paid pilots, even small ones.
- Letters of intent with a price on them.
- A waiting list with a conversion rate, not just a size.
- Weekly active usage from a small group that keeps coming back.

## The ask

Say how much you're raising, on what instrument (a SAFE in the US, often a SAFE or convertible note in Canada too), and what the money gets you to. "Eighteen months, to $1M in annual revenue" is an ask. "To accelerate growth" is not.

## What to do with this

Cut the deck to ten slides. Write the one-liner last, after you've written the rest, because that is when you will finally know what you're building.`,
      authorId: marcus.id,
      viewCount: 1840,
      publishedAt: days(-24),
      status: "published",
      tags: [funding],
    },
    {
      slug: draftSlug(),
      title: "Moving three small SaaS products to annual plans",
      excerpt: "What happened to churn, cash and my stress levels when I asked every customer to switch to annual billing.",
      body: `For two years every customer across my three products paid monthly. In March I asked all of them to switch to annual plans. Here is what happened.

## Why I did it

Monthly billing felt friendly, but it meant every month was a chance to leave. Card failures alone cost me about 2% of revenue a month. As a solo founder, I also wanted cash in the bank before the summer slowdown.

## The offer

Two months free for switching to annual, framed as "pay for ten, get twelve." I emailed everyone personally, not from a marketing tool, and I sent one reminder a week later.

## What happened

- About 38% of customers switched within three weeks.
- Monthly churn across the whole base dropped from 4.1% to 2.6% by the end of the quarter, mostly because annual customers can't churn monthly.
- I collected roughly five months of revenue up front, which let me stop doing contract work.

## What I'd do differently

I would have made annual the default on the pricing page from day one, with monthly as the option, not the other way round. And I'd have asked earlier. The customers who switched were happy to be asked; several said they would have done it a year ago.

## The trade-off

Refund requests went up slightly, and one customer asked for a pro-rated refund after four months. I gave it. Being reasonable about the edge cases is part of the deal.`,
      authorId: sam.id,
      viewCount: 0,
      publishedAt: null,
      submittedAt: days(-1),
      status: "in_review",
      tags: [growth, sales],
    },
    {
      slug: draftSlug(),
      title: "What forty clinic demos taught us about onboarding",
      excerpt: "Notes from a year of demos at physio and dental clinics.",
      body: `We have now run about forty demos for physiotherapy and dental clinics. The product barely changed between the first and the fortieth. The demo changed completely.

## The front desk decides

We started by demoing to clinic owners. They nodded and then nothing happened. The person who actually decides is whoever runs the front desk.

(Still writing: the three questions every front desk asks, and the setup checklist we now send before the call.)`,
      authorId: you.id,
      viewCount: 0,
      publishedAt: null,
      status: "draft",
      tags: [product],
    },
    {
      slug: draftSlug(),
      title: "Our investment thesis, in plain language",
      excerpt: "What the Founda Fund invests in, what it doesn't, and what happens after you apply.",
      body: "Draft. Sections to come: what we fund, cheque sizes, what we ask for, and how long a decision takes.",
      authorId: staff.id,
      viewCount: 0,
      publishedAt: null,
      status: "draft",
      tags: [funding],
    },
  ];

  for (const p of posts) {
    const { tags, ...data } = p;
    await prisma.post.create({
      data: {
        ...data,
        readingMinutes: minutes(p.body),
        tags: { create: tags.map((t) => ({ tagId: t.id })) },
      },
    });
  }

  // -------------------------------------------------------------------------
  // Training — self-serve tool courses and cohort programs
  // -------------------------------------------------------------------------

  // Lesson bodies are plain Markdown (see lib/markdown.tsx for the subset).
  const md = (...lines: string[]) => lines.join("\n");
  const DEMO_VIDEO_A = "https://www.youtube.com/watch?v=CBYhVcO4WgI";
  const DEMO_VIDEO_B = "https://www.youtube.com/watch?v=1hHMwLxN6EM";

  const claudeCourse = await prisma.course.create({
    data: {
      slug: "claude-code-for-non-engineers",
      title: "Claude Code for Non-Engineers",
      summary: "Ship a working feature to a real codebase without a computer science degree.",
      description: md(
        "Six lessons that take you from an empty terminal to a merged change. You will learn how to scope a request, read a diff well enough to catch mistakes, and recover when the model does something you did not ask for.",
        "",
        "## Who it's for",
        "",
        "- Founders who can describe the product clearly but have never opened a terminal",
        "- Designers and operators who want to fix small things without waiting a week",
        "- Anyone who has tried an AI coding tool, got a mess, and gave up",
        "",
        "You'll need a laptop, a GitHub account and about two hours. No paid plan is needed.",
      ),
      kind: "tool_training",
      level: "beginner",
      minTier: "free",
      priceCents: 0,
      instructorId: sam.id,
      // Older than six months, so members see the "last reviewed" note.
      lastReviewedAt: days(-230),
      lessons: {
        create: [
          {
            order: 1,
            title: "What the tool is actually doing",
            durationMin: 8,
            isPreview: true,
            videoUrl: DEMO_VIDEO_A,
            body: md(
              "Before you type anything, it helps to know what happens when you press enter.",
              "",
              "The tool reads the files you point it at, writes a plan, and then proposes edits. It does not remember yesterday's session, and it does not know what your customers asked for unless you tell it.",
              "",
              "## Three things to keep in mind",
              "",
              "1. It only sees what you show it. Name the files.",
              "2. It is confident even when it is wrong. Check the result, not the explanation.",
              "3. Every change is reversible if you commit often.",
              "",
              "Watch the short video above, then open a terminal in any folder and run the tool once, just to see the prompt.",
            ),
          },
          {
            order: 2,
            title: "Scoping a request so it stays scoped",
            durationMin: 12,
            body: md(
              "Most bad results come from requests that are too big. \"Add billing\" touches twenty files. \"Add a Cancel button to the billing page that calls the existing cancel function\" touches one.",
              "",
              "## A good request names",
              "",
              "- **The file** you expect to change",
              "- **The behaviour** you want, in one sentence",
              "- **The boundary**: what must not change",
              "",
              "> Change only `app/settings/page.tsx`. Add a link to /billing under the email field. Don't touch the layout.",
              "",
              "If you can't name the file, ask the tool to find it first, in a separate request.",
            ),
          },
          {
            order: 3,
            title: "Reading a diff",
            durationMin: 14,
            body: md(
              "You do not need to understand every line. You need to spot the three that matter.",
              "",
              "Red lines were removed, green lines were added. Start with the red: anything deleted that you didn't ask to delete is the most common mistake.",
              "",
              "## A two-minute check",
              "",
              "1. Count the files changed. More than you expected? Stop and ask why.",
              "2. Read every removed line.",
              "3. Search the diff for words like `delete`, `drop` and `force`.",
              "",
              "If something looks off, say so plainly: \"You removed the email check on line 40. Put it back.\"",
            ),
          },
          {
            order: 4,
            title: "Committing in small pieces",
            durationMin: 10,
            body: md(
              "A commit is a save point. Small commits make it easy to undo one bad step without losing the good ones.",
              "",
              "- Commit after every change that works, even a tiny one",
              "- Write the message for a stranger: what changed and why",
              "- Never commit secrets such as `.env` files or API keys",
              "",
              "Ask the tool to commit for you, but read the message it writes before you accept it.",
            ),
          },
          {
            order: 5,
            title: "When it goes wrong",
            durationMin: 11,
            body: md(
              "It will go wrong. The skill is noticing early and backing out cleanly.",
              "",
              "## Signs to stop",
              "",
              "- The same error comes back after two fixes",
              "- The change keeps growing into files you didn't mention",
              "- You no longer understand what it is trying to do",
              "",
              "Revert to your last commit, write a smaller request, and try again. If it fails twice more, ask a person. That's not giving up; it's how working engineers use these tools too.",
            ),
          },
          {
            order: 6,
            title: "Your first real change",
            durationMin: 25,
            body: md(
              "Time to ship something. Pick one small, visible change in a project you care about: a typo on the pricing page, a missing link, a clearer error message.",
              "",
              "1. Write the request using the checklist from lesson 2",
              "2. Read the diff with the two-minute check",
              "3. Commit with a clear message",
              "4. Open a pull request and ask someone to look",
              "",
              "Share what you changed in the Founder Feed. Small wins are worth posting.",
            ),
          },
        ],
      },
    },
  });

  const evalsCourse = await prisma.course.create({
    data: {
      slug: "evals-for-llm-products",
      title: "Evals for LLM Products",
      summary: "Build an evaluation suite that tells you the truth about your model's behaviour.",
      description: "Most eval suites are built from the examples the prompts were written against, which is why they report numbers nobody believes. This course covers building a set from real failures, scoring without a human in the loop, and wiring it into CI.",
      kind: "tool_training",
      level: "intermediate",
      // Included with Founder Access, or bought once.
      minTier: "access",
      priceCents: 4900,
      currency: "usd",
      instructorId: aisha.id,
      lastReviewedAt: days(-5),
      lessons: {
        create: [
          {
            order: 1,
            title: "Why your current evals pass",
            durationMin: 9,
            isPreview: true,
            videoUrl: DEMO_VIDEO_B,
            body: md(
              "Most eval sets are written by the same person who wrote the prompt, from the same examples. Of course they pass.",
              "",
              "This is selection bias: you tested the cases you already thought about. Real users bring the cases you didn't.",
              "",
              "## What a useful eval set looks like",
              "",
              "- At least half the cases come from real usage, not imagination",
              "- It includes inputs that should be refused or answered with \"I don't know\"",
              "- It fails sometimes. A suite at 100% is telling you nothing.",
            ),
          },
          {
            order: 2,
            title: "Sourcing cases from real failures",
            durationMin: 16,
            body: md(
              "Your best eval cases are already sitting in your support inbox.",
              "",
              "1. Export the last 90 days of support tickets that mention the AI feature",
              "2. Tag each one: wrong answer, refused when it shouldn't, too slow, confusing",
              "3. Turn the top 30 into test inputs with the answer a good human would give",
              "",
              "Abandoned sessions are the second source. If someone asked a question and left without clicking anything, the answer probably missed.",
              "",
              "Remove names, emails and account numbers before anything goes into a test file.",
            ),
          },
          {
            order: 3,
            title: "Scoring without humans",
            durationMin: 18,
            body: md(
              "Humans are the gold standard, and too slow to run on every change. You need automatic scoring you can trust most of the time.",
              "",
              "## Three options, from strict to flexible",
              "",
              "- **Exact checks**: the answer contains the right number, link or field. Cheap and reliable.",
              "- **Rubrics**: a written list of what a good answer includes, scored item by item.",
              "- **Model graders**: another model judges the answer against the rubric.",
              "",
              "Model graders drift. Every month, have a person score 20 cases by hand and compare. If they disagree more than one time in five, rewrite the rubric.",
            ),
          },
          {
            order: 4,
            title: "Running evals in CI",
            durationMin: 14,
            body: md(
              "An eval suite nobody runs is a document. Put it in the deploy pipeline so a regression blocks the release.",
              "",
              "- Run the fast exact checks on every pull request",
              "- Run the full suite, with model grading, nightly and before each release",
              "- Fail the build when the score drops more than two points from the last release",
              "",
              "Keep the results history. A slow slide over six releases is easier to see on a chart than in any single run.",
            ),
          },
        ],
      },
    },
  });

  const programCourse = await prisma.course.create({
    data: {
      slug: "founder-program",
      title: "The Founder Program",
      summary: "An eight-week cohort for founders going from prototype to first paying customers.",
      description: "Small cohorts, weekly live sessions, and a working group of six founders at the same stage. Ends with Demo Day. Applications are reviewed by the platform team.",
      kind: "program",
      level: "intermediate",
      // Included with Founder Pro; not sold on its own.
      minTier: "pro",
      priceCents: 0,
      instructorId: staff.id,
      cohorts: {
        create: [
          { name: "Fall 2026", startsAt: days(30), endsAt: days(86), capacity: 30, priceCents: 149900 },
          { name: "Winter 2027", startsAt: days(140), endsAt: days(196), capacity: 30, priceCents: 149900 },
        ],
      },
      lessons: {
        create: [
          {
            order: 1,
            title: "Week 1: Who is this for, exactly?",
            durationMin: 90,
            isPreview: true,
            body: md(
              "\"Small businesses\" is not a customer. \"Physio clinics in Ontario with two to five practitioners who still book by phone\" is.",
              "",
              "This week you narrow until it hurts. A narrow first customer is easier to find, easier to talk to, and easier to sell to.",
              "",
              "## This week's work",
              "",
              "1. Write your customer in one sentence, with a place, a size and a problem",
              "2. List 40 real businesses or people who match it, by name",
              "3. Share the sentence with your working group and let them push back",
              "",
              "If the list of 40 is hard to make, the sentence is still too vague.",
            ),
          },
          {
            order: 2,
            title: "Week 2: Talking to twenty of them",
            durationMin: 90,
            body: md(
              "Interviews should produce decisions, not compliments.",
              "",
              "- Ask about the last time the problem happened, not whether they'd use your product",
              "- Ask what they tried and what it cost them",
              "- Stay quiet longer than feels comfortable",
              "",
              "After each call, write down one thing that surprised you. If nothing did, you were pitching, not listening.",
              "",
              "Goal for the week: twenty conversations booked, ten done.",
            ),
          },
          {
            order: 3,
            title: "Week 3: Charging money",
            durationMin: 90,
            videoUrl: DEMO_VIDEO_A,
            body: md(
              "Your first price is almost certainly too low. That's fine; the point is to ask for money at all.",
              "",
              "## Setting a first price",
              "",
              "- Start from what the problem costs them today, in hours or dollars",
              "- Pick a number that makes you a little nervous to say out loud",
              "- Quote in your customer's currency: CAD for Canadian customers, USD for US",
              "",
              "Ask five of last week's interviewees to pay for a pilot. Count the yeses, and write down exactly why each no was a no.",
            ),
          },
          {
            order: 4,
            title: "Week 4: The first ten customers",
            durationMin: 90,
            body: md(
              "The first ten customers come from things that do not scale. Do them on purpose.",
              "",
              "1. Onboard every customer yourself, on a call",
              "2. Fix their top complaint within a week",
              "3. Ask each one for a single introduction to someone like them",
              "",
              "Keep a simple sheet: who, when they started, what they pay, what they asked for. That sheet becomes your roadmap for the rest of the program.",
            ),
          },
        ],
      },
    },
  });

  // Enrollments, including one for the demo account with partial progress.
  const claudeLessons = await prisma.lesson.findMany({
    where: { courseId: claudeCourse.id },
    orderBy: { order: "asc" },
  });
  const yourEnrollment = await prisma.enrollment.create({
    data: { courseId: claudeCourse.id, userId: you.id, status: "active" },
  });
  for (const lesson of claudeLessons.slice(0, 3)) {
    await prisma.lessonProgress.create({
      data: { enrollmentId: yourEnrollment.id, lessonId: lesson.id },
    });
  }
  await prisma.enrollment.create({ data: { courseId: claudeCourse.id, userId: lena.id, status: "completed" } });
  await prisma.enrollment.create({ data: { courseId: evalsCourse.id, userId: sam.id, status: "active" } });

  const fallCohort = await prisma.cohort.findFirstOrThrow({ where: { courseId: programCourse.id, name: "Fall 2026" } });
  await prisma.enrollment.create({
    data: { courseId: programCourse.id, cohortId: fallCohort.id, userId: maya.id, status: "active" },
  });

  // -------------------------------------------------------------------------
  // Companies — one model behind the portfolio and the job board
  // -------------------------------------------------------------------------

  const routeworks = await prisma.company.create({
    data: { slug: "routeworks", name: "Routeworks", tagline: "Routing software for mid-size freight carriers", description: "Routeworks plans daily routes for carriers running 20–200 trucks, the segment too small for enterprise TMS and too big for spreadsheets.", websiteUrl: "https://routeworks.example.com", logoEmoji: "🚚", color: "#0ea5e9", stage: "seed", teamSize: "6-15", sectors: "Logistics,AI", ownerUserId: maya.id, isPortfolio: true, portfolioBatch: "Spring 2026", announcedAt: days(-40) },
  });
  const ledgerlyCompany = await prisma.company.create({
    data: { slug: "ledgerly", name: "Ledgerly", tagline: "Bookkeeping that reconciles itself", description: "Automated reconciliation for small accounting firms, built around the messy edge cases that break the incumbents.", websiteUrl: "https://ledgerly.example.com", logoEmoji: "📒", color: "#059669", stage: "pre_seed", teamSize: "1-5", sectors: "Fintech,AI", ownerUserId: devon.id, isPortfolio: true, portfolioBatch: "Spring 2026", announcedAt: days(-40) },
  });
  const brightloop = await prisma.company.create({
    data: { slug: "brightloop", name: "Brightloop", tagline: "Onboarding flows that write themselves", description: "Generates and A/B tests product onboarding from your existing docs and session recordings.", logoEmoji: "🔆", color: "#a855f7", stage: "seed", teamSize: "6-15", sectors: "Product,AI", ownerUserId: lena.id, isPortfolio: true, portfolioBatch: "Fall 2025", announcedAt: days(-190) },
  });
  const harborCompany = await prisma.company.create({
    data: { slug: "harbor-systems", name: "Harbor Systems", tagline: "Compliance monitoring for regulated fintech", description: "Continuous compliance checks for companies that hold a license and cannot afford a surprise.", logoEmoji: "⚓", color: "#334155", stage: "series_a", teamSize: "16-50", sectors: "Fintech", isPortfolio: false },
  });

  const jobs = [
    { companyId: routeworks.id, postedById: maya.id, title: "Founding Backend Engineer", description: "Own the routing engine end to end. You will be the third engineer and the first hire who touches the optimization core.\n\nWe care that you have shipped something hard and can explain the trade-offs you made.", roleType: "eng", employment: "full_time", locationMode: "remote", location: "Remote (UTC+0 to UTC+3)", salaryMinCents: 12000000, salaryMaxCents: 16000000, equityMin: 0.5, equityMax: 1.5, expiresAt: days(45) },
    { companyId: routeworks.id, postedById: maya.id, title: "Customer Operations Lead", description: "Our customers run trucks, not software. You will onboard them, learn their workflows, and turn what you hear into the roadmap.", roleType: "ops", employment: "full_time", locationMode: "hybrid", location: "Lagos", salaryMinCents: 6000000, salaryMaxCents: 8500000, equityMin: 0.1, equityMax: 0.4, expiresAt: days(30) },
    { companyId: ledgerlyCompany.id, postedById: devon.id, title: "Full-Stack Engineer (Contract)", description: "Three months, possibly longer. Reconciliation UI and the rules engine behind it.", roleType: "eng", employment: "contract", locationMode: "remote", location: "Remote", salaryMinCents: 8000000, salaryMaxCents: 11000000, expiresAt: days(21) },
    { companyId: brightloop.id, postedById: lena.id, title: "Product Designer", description: "Second designer. You will own the onboarding builder, which is the part of the product customers actually touch every day.", roleType: "design", employment: "full_time", locationMode: "remote", location: "Remote (Europe)", salaryMinCents: 9000000, salaryMaxCents: 12000000, equityMin: 0.2, equityMax: 0.6, expiresAt: days(60) },
    { companyId: harborCompany.id, postedById: staff.id, title: "Compliance Engineer", description: "Translate regulation into checks that run continuously. Prior fintech or regtech experience expected.", roleType: "eng", employment: "full_time", locationMode: "onsite", location: "New York", salaryMinCents: 16000000, salaryMaxCents: 21000000, expiresAt: days(50) },
    { companyId: brightloop.id, postedById: lena.id, title: "Growth Marketer", description: "Closed — filled internally.", roleType: "gtm", employment: "full_time", locationMode: "remote", location: "Remote", status: "closed", expiresAt: days(-5) },
  ];
  for (const j of jobs) await prisma.job.create({ data: j });

  const backendJob = await prisma.job.findFirstOrThrow({ where: { title: "Founding Backend Engineer" } });
  await prisma.jobApplication.create({
    data: { jobId: backendJob.id, userId: sam.id, note: "I have built route optimization before, at a much worse company. Happy to walk through what I would change.", status: "reviewing" },
  });

  // -------------------------------------------------------------------------
  // Funding — one directory, four labels
  // -------------------------------------------------------------------------

  const internalFund = await prisma.fundingSource.create({
    data: { slug: "launch-fund", name: "Founda Fund", description: "Our own pre-seed fund. We write first cheques into companies building with AI, usually before revenue, often before incorporation.", logoEmoji: "🚀", color: "#6366f1", kind: "internal_fund", isInternal: true, checkSizeMinCents: 2500000, checkSizeMaxCents: 25000000, stages: "idea,pre_seed", sectors: "AI,Fintech,Logistics,Developer Tools", geos: "Global", applicationMode: "internal_application" },
  });
  await prisma.fundingSource.createMany({
    data: [
      { slug: "northwind-capital", name: "Northwind Capital", description: "Seed-stage fund focused on vertical AI applications in unglamorous industries.", websiteUrl: "https://northwind.example.com", logoEmoji: "🌬️", color: "#0ea5e9", kind: "vc", checkSizeMinCents: 50000000, checkSizeMaxCents: 300000000, stages: "seed,series_a", sectors: "AI,Logistics,Healthcare", geos: "North America,Europe", applicationMode: "intro_request" },
      { slug: "priya-nair-angel", name: "Priya Nair (Angel)", description: "Individual angel writing pre-seed cheques into AI companies. Answers email within a week.", logoEmoji: "💸", color: "#10b981", kind: "angel", checkSizeMinCents: 2500000, checkSizeMaxCents: 10000000, stages: "idea,pre_seed", sectors: "AI,Developer Tools", geos: "Global", applicationMode: "intro_request" },
      { slug: "ai-research-grant", name: "Applied AI Research Grant", description: "Non-dilutive grant for teams publishing or open-sourcing part of their work. Quarterly deadlines.", websiteUrl: "https://grants.example.org", logoEmoji: "🎓", color: "#a855f7", kind: "grant", checkSizeMinCents: 1000000, checkSizeMaxCents: 7500000, stages: "idea,pre_seed,seed", sectors: "AI", geos: "Global", applicationMode: "external_link", applyUrl: "https://grants.example.org/apply" },
      { slug: "mainstreet-revenue-loan", name: "Mainstreet Revenue Loan", description: "Revenue-based financing for companies past $20k MRR. No equity, fixed repayment percentage.", websiteUrl: "https://mainstreet.example.com", logoEmoji: "🏛️", color: "#f59e0b", kind: "loan", checkSizeMinCents: 5000000, checkSizeMaxCents: 100000000, stages: "seed,growth", sectors: "SaaS,Fintech", geos: "North America", applicationMode: "external_link", applyUrl: "https://mainstreet.example.com/apply" },
      { slug: "atlas-accelerator", name: "Atlas Accelerator", description: "Twelve-week programme, $150k for 7%, ending in a demo day with 200+ investors.", websiteUrl: "https://atlas.example.com", logoEmoji: "🗺️", color: "#ec4899", kind: "accelerator", checkSizeMinCents: 15000000, checkSizeMaxCents: 15000000, stages: "pre_seed,seed", sectors: "AI,SaaS,Consumer", geos: "Global", applicationMode: "external_link", applyUrl: "https://atlas.example.com/apply" },
    ],
  });

  await prisma.fundingApplication.create({
    data: { sourceId: internalFund.id, userId: maya.id, companyId: routeworks.id, stage: "seed", askCents: 75000000, blurb: "Raising a seed to expand from route planning into dispatch. 40 carriers paying, $31k MRR, growing 18% month over month.", status: "in_review", staffNote: "Strong retention. Confirm the churn figure from Q1 before the partner meeting." },
  });
  await prisma.fundingApplication.create({
    data: { sourceId: internalFund.id, userId: sam.id, stage: "pre_seed", askCents: 15000000, blurb: "Solo founder, three products, one of them at $4k MRR. Want to focus on the one that works.", status: "submitted" },
  });

  await prisma.investment.create({
    data: { companyId: routeworks.id, sourceId: internalFund.id, roundName: "Pre-Seed", amountCents: 25000000, investedAt: days(-220), isPublic: true },
  });
  await prisma.investment.create({
    data: { companyId: ledgerlyCompany.id, sourceId: internalFund.id, roundName: "Pre-Seed", amountCents: 15000000, investedAt: days(-120), isPublic: true },
  });
  await prisma.investment.create({
    data: { companyId: brightloop.id, sourceId: internalFund.id, roundName: "Pre-Seed", amountCents: 20000000, investedAt: days(-380), isPublic: false },
  });

  // -------------------------------------------------------------------------
  // Memberships
  //
  // The demo account is on Founder Access, so both "unlocked" (First-Time
  // Founders) and "upgrade to Pro" (industry circles, office hours, pitch
  // night) are one click away. Everyone else covers the remaining tiers.
  // -------------------------------------------------------------------------

  const periodEnd = (monthsAhead: number) => {
    const d = new Date(NOW);
    d.setMonth(d.getMonth() + monthsAhead);
    return d;
  };

  await prisma.membershipSubscription.createMany({
    data: [
      { userId: you.id, tier: "access", interval: "monthly", currentPeriodEnd: periodEnd(1) },
      { userId: maya.id, tier: "pro", interval: "annual", currentPeriodEnd: periodEnd(9) },
      { userId: sam.id, tier: "pro", interval: "monthly", currentPeriodEnd: periodEnd(1) },
      { userId: devon.id, tier: "pro", interval: "monthly", currentPeriodEnd: periodEnd(1), cancelAtPeriodEnd: true },
      { userId: priya.id, tier: "elite", interval: "annual", currentPeriodEnd: periodEnd(5) },
      // Advisors and group owners get complimentary Elite — they are the product.
      ...[sarah, marcus, aisha, tom, nadia, david].map((u) => ({
        userId: u.id,
        tier: "elite",
        interval: "annual",
        currentPeriodEnd: periodEnd(12),
      })),
      // Lapsed: has a row, but the period ended — resolves to Community.
      { userId: lena.id, tier: "access", interval: "monthly", status: "cancelled", currentPeriodEnd: days(-10) },
    ],
  });

  // Something in the staff queue on first load.
  await prisma.membershipApplication.create({
    data: {
      userId: sam.id,
      tier: "elite",
      company: "Three Small Products",
      website: "https://sam.example.com",
      stage: "revenue",
      role: "Solo founder",
      reason: "Three profitable micro-SaaS products, $14k MRR combined, no employees. I'm deciding whether to consolidate into one company and hire, and I want to be in a room with founders who've made that call — not another course.",
    },
  });

  // -------------------------------------------------------------------------
  // Workspace
  //
  // One free room so Community members can try it; the rest follow the tier
  // ladder. History only — no live sessions are seeded, because a "live" row
  // with no heartbeat behind it is exactly the ghost the DAL sweeps away.
  // -------------------------------------------------------------------------

  const workRooms = await Promise.all(
    [
      { slug: "open-floor", name: "Open Floor", kind: "social", minTier: "free", sortOrder: 0,
        description: "Drop in, say hi, get to work. Quick chats welcome between sprints." },
      { slug: "deep-work", name: "Deep Work", kind: "focus", minTier: "access", sortOrder: 1,
        description: "Cameras on, mics off, heads down. For the work that needs your whole brain." },
      { slug: "build-sprint", name: "Build Sprint", kind: "sprint", minTier: "access", sortOrder: 2,
        description: "Shipping something today? Post the goal, sprint, and tell the room when it's live." },
      { slug: "pro-studio", name: "Pro Studio", kind: "focus", minTier: "pro", sortOrder: 3,
        description: "A quieter room for founders actively building — investors updates, hiring, the hard stuff." },
    ].map((data) => prisma.workRoom.create({ data })),
  );
  const roomBySlug = Object.fromEntries(workRooms.map((r) => [r.slug, r]));

  // Deterministic pseudo-random so every reseed looks the same.
  let seedState = 42;
  const rand = () => ((seedState = (seedState * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

  const goals = [
    "Investor update for October",
    "Onboarding flow v2",
    "Cold outreach — 40 emails",
    "Pricing page copy",
    "Fix the billing webhook",
    "Customer interview notes",
    "Seed deck financials",
    "Hiring plan for Q1",
  ];

  type SessionSeed = { roomId: string; userId: string; goal: string; startedAt: Date; endedAt: Date; lastSeenAt: Date; focusSeconds: number; cameraOn: boolean };
  const history: SessionSeed[] = [];
  const workers: { id: string; rooms: string[]; daily: number }[] = [
    { id: you.id, rooms: ["deep-work", "build-sprint"], daily: 0.7 },
    { id: maya.id, rooms: ["pro-studio", "deep-work"], daily: 0.9 },
    { id: sam.id, rooms: ["build-sprint", "pro-studio"], daily: 0.85 },
    { id: devon.id, rooms: ["deep-work"], daily: 0.6 },
    { id: lena.id, rooms: ["open-floor"], daily: 0.5 },
    { id: priya.id, rooms: ["pro-studio"], daily: 0.3 },
  ];

  for (const w of workers) {
    for (let d = 13; d >= 1; d--) {
      if (rand() > w.daily) continue;
      const sittings = 1 + Math.floor(rand() * 2);
      let hour = 8 + Math.floor(rand() * 4);
      for (let k = 0; k < sittings; k++) {
        const start = days(-d);
        start.setHours(hour, Math.floor(rand() * 60), 0, 0);
        const minutes = 35 + Math.floor(rand() * 150);
        const end = new Date(start.getTime() + minutes * 60_000);
        history.push({
          roomId: roomBySlug[w.rooms[Math.floor(rand() * w.rooms.length)]].id,
          userId: w.id,
          goal: goals[Math.floor(rand() * goals.length)],
          startedAt: start,
          endedAt: end,
          lastSeenAt: end,
          focusSeconds: minutes * 60,
          cameraOn: rand() > 0.2,
        });
        hour += Math.ceil(minutes / 60) + 1;
      }
    }
  }
  await prisma.workSession.createMany({ data: history });

  // -------------------------------------------------------------------------
  // Notifications for the demo account
  // -------------------------------------------------------------------------

  await prisma.notification.createMany({
    data: [
      { userId: you.id, actorId: aisha.id, kind: "booking", title: "Aisha Khan confirmed your architecture review", href: "/mentors/aisha-khan" },
      { userId: you.id, actorId: david.id, kind: "group_post", title: "New post in First-Time Founders", href: "/groups/first-time-founders" },
      { userId: you.id, kind: "event_reminder", title: "Claude Code for Founders starts in 5 days", href: "/events", readAt: days(-1) },
    ],
  });


  // -------------------------------------------------------------------------
  // Feed
  // -------------------------------------------------------------------------

  const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000);
  type SeedUpdate = { shipped?: string; metric?: string; ask?: string };
  const feedSeed: { author: { id: string }; at: Date; body: string; media?: { kind: string; url: string; title?: string }; update?: SeedUpdate }[] = [
    { author: maya, at: hoursAgo(2), body: "Signed our sixth carrier this morning. The thing that finally worked: we stopped demoing the product and started running their real routes from last week side by side with what their dispatcher did. Hard to argue with 11% fewer miles on your own data.", update: { shipped: "Signed carrier number six", metric: "6 carriers · 11% fewer miles" } },
    { author: sam, at: hoursAgo(5), body: "Worth rewatching before you scope your next build. The part about launching with something embarrassingly small still applies to every product I've shipped.", media: { kind: "embed", url: "https://www.youtube.com/embed/1hHMwLxN6EM", title: "Michael Seibel - How to Plan an MVP" } },
    { author: lena, at: hoursAgo(9), body: "Brightloop is in public beta. Eight months, two rewrites, one very patient design partner.\n\nIf you have a product with an onboarding flow you secretly hate, I would love 20 minutes of your time this week.", update: { shipped: "Brightloop public beta", ask: "20 minutes with founders whose onboarding needs work" } },
    { author: sam, at: hoursAgo(14), body: "Two years of running three products on my own. Annual plans finally went live everywhere, and about a third of new customers picked them in the first week. Month-two churn is still the number I can't move.", update: { shipped: "Annual plans on all three products", metric: "$14.6k MRR · +4% this month", ask: "Ideas for cutting month-two churn" } },
    { author: devon, at: hoursAgo(36), body: "Moved support from four people's inboxes into one shared queue with a two-hour first-reply target. Took a week to set up and the complaints about slow replies stopped almost immediately.", update: { shipped: "Shared support queue with reply targets", metric: "First reply under 2 hours" } },
    { author: devon, at: hoursAgo(20), body: "Small ops tip that saves us a week every quarter: put the renewal date for every tool in one calendar with a two-week reminder. We cancelled $1,900/month of software nobody had opened since spring." },
    { author: priya, at: hoursAgo(28), body: "What I look for in a first meeting at pre-seed, in order:\n\n1. Do you understand the customer better than anyone I have met?\n2. Have you already done something unscalable to get users?\n3. Can you explain why now?\n\nThe deck matters much less than people think." },
    { author: david, at: hoursAgo(46), body: "Hired our first salesperson too early at my first company and too late at my second. The right moment, for us, was when I was closing deals with a repeatable script and no longer improvising. Write the script first." },
    { author: tom, at: hoursAgo(70), body: "A classic for anyone starting out. The first lecture alone is worth the hour.", media: { kind: "embed", url: "https://www.youtube.com/embed/CBYhVcO4WgI", title: "Lecture 1 - How to Start a Startup" } },
    { author: you, at: hoursAgo(96), body: "First paying clinic for Tallyroom. $149/month, three physiotherapists, and a very long list of feature requests. Grateful to everyone in the Build Sprint room for keeping me honest these last few weeks.", update: { shipped: "First paying clinic for Tallyroom", metric: "$149/month · 3 physiotherapists" } },
  ];
  const feedPosts = [];
  for (const f of feedSeed) {
    feedPosts.push(
      await prisma.feedPost.create({
        data: {
          authorId: f.author.id,
          body: f.body,
          createdAt: f.at,
          mediaKind: f.media?.kind,
          mediaUrl: f.media?.url,
          mediaTitle: f.media?.title,
          ...(f.update
            ? { kind: "update", updateShipped: f.update.shipped, updateMetric: f.update.metric, updateAsk: f.update.ask }
            : {}),
        },
      }),
    );
  }
  const likers = [you, maya, devon, priya, sam, lena, sarah, marcus, aisha, tom, nadia, david];
  for (const [i, post] of feedPosts.entries()) {
    const who = likers.filter((u, k) => u.id !== post.authorId && (k + i) % 3 !== 0);
    await prisma.feedReaction.createMany({ data: who.map((u) => ({ postId: post.id, userId: u.id })) });
    await prisma.feedPost.update({ where: { id: post.id }, data: { likeCount: who.length } });
  }
  const feedComments: [number, { id: string }, string][] = [
    [0, priya, "Using their own data in the demo is such a good move. Congrats on number six."],
    [0, devon, "11% is a big number for a carrier. How long did the side-by-side take to set up?"],
    [0, maya, "About two days per carrier now. The first one took two weeks."],
    [2, nadia, "Congrats Lena. Happy to be one of the 20 minutes."],
    [6, sam, "Number two is the one most of us skip."],
    [9, david, "The first paying customer is the hardest one. Well done."],
  ];
  for (const [n, [idx, author, body]] of feedComments.entries()) {
    await prisma.feedComment.create({
      data: { postId: feedPosts[idx].id, authorId: author.id, body, createdAt: new Date(feedPosts[idx].createdAt.getTime() + (n + 1) * 1_800_000) },
    });
  }
  for (const post of feedPosts) {
    const n = await prisma.feedComment.count({ where: { postId: post.id } });
    await prisma.feedPost.update({ where: { id: post.id }, data: { commentCount: n } });
  }


  // -------------------------------------------------------------------------
  // Network and co-founder matching
  // -------------------------------------------------------------------------

  const follows: [{ id: string }, { id: string }[]][] = [
    [you, [maya, sam, lena, priya, david]],
    [maya, [priya, devon, you, aisha]],
    [sam, [lena, tom, you]],
    [lena, [nadia, sam, maya]],
    [devon, [maya, tom]],
    [priya, [maya, marcus]],
    [david, [you, sam]],
    [tom, [sam, devon, lena]],
    [aisha, [maya]],
  ];
  await prisma.follow.createMany({
    data: follows.flatMap(([a, list]) => list.map((b) => ({ followerId: a.id, followingId: b.id }))),
  });

  await prisma.cofounderProfile.createMany({
    data: [
      { userId: you.id, headline: "Scheduling for physio and dental clinics. Looking for a technical co-founder.", about: "First paying clinic signed, three more in trial. I've run product at a health-tech startup and handle sales, onboarding and pricing. I need someone who wants to own the product's engineering: scheduling, reminders, payments integrations.", bring: "business", seeking: "technical", skills: "Sales, Product, Pricing, Healthcare operations", industries: "Health tech, SaaS", stage: "launched", commitment: "full_time", equity: "equal", location: "Toronto, ON", remoteOk: true },
      { userId: sam.id, headline: "Engineer with three profitable micro-SaaS products, looking for a go-to-market partner.", about: "I build fast and ship weekly. What I don't do well is sell. Looking for someone who loves talking to customers and wants to turn one of these products into a real company.", bring: "technical", seeking: "business", skills: "TypeScript, Postgres, AI, Payments", industries: "Developer tools, SaaS", stage: "revenue", commitment: "full_time", equity: "negotiable", location: "Austin, TX", remoteOk: true },
      { userId: lena.id, headline: "Designer-founder, onboarding tools in public beta. Need a technical partner.", about: "Brightloop is live with 40 beta teams. I designed and built the first version with no-code tools and it's hitting its limits. Looking for an engineer who cares about product quality.", bring: "design", seeking: "technical", skills: "Product design, Research, No-code", industries: "SaaS, Productivity", stage: "launched", commitment: "full_time", equity: "equal", location: "Montréal, QC", remoteOk: true },
      { userId: tom.id, headline: "Growth operator ready to join an early team as co-founder.", about: "Took two startups from launch to 10k users. Happy to join a technical founder with early traction in B2B. Strong on outbound, content and pricing experiments.", bring: "business", seeking: "technical", skills: "Growth, Outbound, Content, Analytics", industries: "B2B SaaS, Marketplaces", stage: "idea", commitment: "flexible", equity: "open", location: "Chicago, IL", remoteOk: true },
      { userId: devon.id, headline: "Operations lead exploring logistics software, looking for an industry expert.", about: "I've run ops at two seed-stage companies. Exploring tools for small freight brokers and want to partner with someone who has worked in the industry.", bring: "business", seeking: "domain", skills: "Operations, Hiring, Finance", industries: "Logistics", stage: "idea", commitment: "part_time", equity: "negotiable", location: "Vancouver, BC", remoteOk: false },
    ],
  });
  await prisma.introRequest.create({
    data: { fromId: sam.id, toId: you.id, message: "Saw you've got a paying clinic already. I've built scheduling and payments into two of my products and would love to hear how you're thinking about the stack. Coffee chat this week?" },
  });
  await prisma.notification.create({
    data: { userId: you.id, actorId: sam.id, kind: "intro", title: "Sam Whitfield would like a co-founder intro", href: "/cofounders?tab=intros" },
  });

  // Questions were created "now"; spread them over the last two weeks so the
  // feed interleaves them with posts the way real activity would.
  const qs = await prisma.question.findMany({ orderBy: { id: "asc" }, select: { id: true } });
  for (const [i, q] of qs.entries()) {
    const askedAt = hoursAgo(7 + i * 29);
    await prisma.question.update({ where: { id: q.id }, data: { createdAt: askedAt } });
    // Answers and comments follow the question by a few hours, never before it.
    const answers = await prisma.answer.findMany({ where: { questionId: q.id }, orderBy: { id: "asc" }, select: { id: true } });
    for (const [k, a] of answers.entries()) {
      await prisma.answer.update({ where: { id: a.id }, data: { createdAt: new Date(askedAt.getTime() + (k + 1) * 2.5 * 3_600_000) } });
    }
    await prisma.comment.updateMany({ where: { OR: [{ questionId: q.id }, { answer: { questionId: q.id } }] }, data: { createdAt: new Date(askedAt.getTime() + 5 * 3_600_000) } });
  }

  await seedAuthUsers();

  const counts = {
    users: await prisma.user.count(),
    feedPosts: await prisma.feedPost.count(),
    follows: await prisma.follow.count(),
    cofounderListings: await prisma.cofounderProfile.count(),
    questions: await prisma.question.count(),
    advisors: await prisma.advisorProfile.count(),
    offerings: await prisma.offering.count(),
    events: await prisma.event.count(),
    groups: await prisma.group.count(),
    subscriptions: await prisma.membershipSubscription.count(),
    workRooms: await prisma.workRoom.count(),
    workSessions: await prisma.workSession.count(),
    posts: await prisma.post.count(),
    courses: await prisma.course.count(),
    companies: await prisma.company.count(),
    jobs: await prisma.job.count(),
    partners: await prisma.partner.count(),
    fundingSources: await prisma.fundingSource.count(),
  };
  console.log("Seeded:", counts);
}

/**
 * Creates a Supabase sign-in for every seeded person and links it by authId.
 * Refuses to run against anything but a local Supabase, so demo passwords can
 * never land in a real project.
 */
async function seedAuthUsers() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key || !/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(url)) {
    console.log("Skipping demo sign-ins (not a local Supabase).");
    return;
  }
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // Clear previous demo sign-ins.
  const { data: existing } = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const u of existing?.users ?? []) {
    if (u.email?.endsWith("@founda.local")) await admin.auth.admin.deleteUser(u.id);
  }

  const people = await prisma.user.findMany({ where: { email: { endsWith: "@founda.local" } } });
  for (const p of people) {
    const { data, error } = await admin.auth.admin.createUser({
      email: p.email!,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { name: p.name },
    });
    if (error) throw error;
    await prisma.user.update({ where: { id: p.id }, data: { authId: data.user.id } });
  }
  console.log(`Demo sign-ins: any @founda.local address, password "${DEMO_PASSWORD}" (e.g. alex@founda.local).`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
