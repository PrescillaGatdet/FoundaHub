import {
  BadgeCheck,
  BookOpen,
  Bot,
  Briefcase,
  CalendarDays,
  ClipboardList,
  CreditCard,
  Compass,
  GraduationCap,
  Handshake,
  Kanban,
  LayoutDashboard,
  Megaphone,
  MessagesSquare,
  Newspaper,
  PiggyBank,
  Rocket,
  Tag,
  UserRoundSearch,
  Users,
  UsersRound,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { NavIcon as NavIconName } from "@/lib/nav";

const ICONS: Record<NavIconName, LucideIcon> = {
  feed: Newspaper,
  updates: Megaphone,
  qa: MessagesSquare,
  agent: Bot,
  masterminds: UsersRound,
  mentors: Compass,
  training: GraduationCap,
  events: CalendarDays,
  blog: BookOpen,
  workspace: Video,
  cofounders: Handshake,
  network: Users,
  dealflow: UserRoundSearch,
  pipeline: Kanban,
  perks: Tag,
  funding: PiggyBank,
  jobs: Briefcase,
  experts: BadgeCheck,
  launches: Rocket,
  acquire: ClipboardList,
  dashboard: LayoutDashboard,
  membership: CreditCard,
};

export function NavIcon({ name, className = "h-[18px] w-[18px]" }: { name: NavIconName; className?: string }) {
  const Icon = ICONS[name];
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}
