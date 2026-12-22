// The signed-in app's navigation. One list drives the sidebar, the mobile
// drawer and the "being rebuilt" placeholder, so a section is added in one place.
//
// The "Founda" section (Dashboard, Apply to Programs, Membership) is held back
// until programs are set and funded; Dashboard and Membership stay reachable
// from the account menu.

export type NavIcon =
  | "feed"
  | "updates"
  | "qa"
  | "agent"
  | "masterminds"
  | "mentors"
  | "training"
  | "events"
  | "blog"
  | "workspace"
  | "cofounders"
  | "network"
  | "dealflow"
  | "pipeline"
  | "perks"
  | "funding"
  | "jobs"
  | "experts"
  | "launches"
  | "acquire"
  | "dashboard"
  | "membership";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  /** Sections not yet rebuilt render the placeholder page. */
  ready: boolean;
  /** Only shown to these member roles. */
  roles?: string[];
  /** Phase in which the section is rebuilt; shown on the placeholder. */
  phase?: number;
  summary?: string;
};

export type NavGroup = { label: string; items: NavItem[]; roles?: string[] };

export const NAV: NavGroup[] = [
  {
    label: "Founder Feed",
    items: [
      { href: "/feed", label: "All Content", icon: "feed", ready: true },
      { href: "/feed?show=updates", label: "Updates", icon: "updates", ready: true },
      { href: "/questions", label: "Q&A Discussions", icon: "qa", ready: true },
      { href: "/agent", label: "AI Founder Agent", icon: "agent", ready: true },
    ],
  },
  {
    label: "Learn",
    items: [
      { href: "/groups", label: "Private Masterminds", icon: "masterminds", ready: true },
      { href: "/mentors", label: "Mentorship", icon: "mentors", ready: true },
      { href: "/training", label: "Training & Courses", icon: "training", ready: true },
      { href: "/events", label: "Events", icon: "events", ready: true },
      { href: "/blog", label: "Blog", icon: "blog", ready: true },
    ],
  },
  {
    label: "Connect",
    items: [
      { href: "/workspace", label: "Live Workspace", icon: "workspace", ready: true },
      { href: "/cofounders", label: "Co-founder Matching", icon: "cofounders", ready: true, roles: ["Founder", "Operator"] },
      { href: "/network", label: "Network", icon: "network", ready: true },
    ],
  },
  {
    label: "Deal Flow",
    roles: ["Investor"],
    items: [
      {
        href: "/dealflow",
        label: "Matched Startups",
        icon: "dealflow",
        ready: false,
        phase: 4,
        summary: "Startups matched to your thesis, stage and cheque size.",
      },
      {
        href: "/pipeline",
        label: "My Pipeline",
        icon: "pipeline",
        ready: false,
        phase: 4,
        summary: "Track the companies you are talking to, from first look to decision.",
      },
    ],
  },
  {
    label: "Grow",
    items: [
      {
        href: "/perks",
        label: "Software Perks",
        icon: "perks",
        ready: false,
        roles: ["Founder", "Operator"],
        phase: 4,
        summary: "Credits and discounts on the software founders use, claimed in a couple of clicks.",
      },
      {
        href: "/funding",
        label: "Funding",
        icon: "funding",
        ready: false,
        phase: 4,
        summary: "Grants, angels, funds and accelerators for Canadian and US founders, with intro requests through Founda.",
      },
      {
        href: "/jobs",
        label: "Startup Jobs",
        icon: "jobs",
        ready: false,
        phase: 4,
        summary: "Roles at early-stage companies, with salary and equity ranges up front.",
      },
      {
        href: "/experts",
        label: "Expert Consultants",
        icon: "experts",
        ready: false,
        phase: 4,
        summary: "Book paid sessions with specialists in legal, finance, growth and engineering.",
      },
    ],
  },
  {
    label: "Marketplace",
    items: [
      {
        href: "/launches",
        label: "New Launches",
        icon: "launches",
        ready: false,
        phase: 4,
        summary: "Products members have just shipped. Try them, give feedback, and back the ones you like.",
      },
      {
        href: "/acquire",
        label: "Buy / Sell a Company",
        icon: "acquire",
        ready: false,
        roles: ["Founder", "Investor", "Operator"],
        phase: 4,
        summary: "List a company for sale or find one to acquire, with private data rooms for serious buyers.",
      },
    ],
  },
];

export function navFor(role: string): NavGroup[] {
  return NAV.filter((g) => !g.roles || g.roles.includes(role))
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || i.roles.includes(role)) }))
    .filter((g) => g.items.length > 0);
}

export function placeholderFor(segment: string): NavItem | undefined {
  return NAV.flatMap((g) => g.items).find((i) => !i.ready && i.href === `/${segment}`);
}
