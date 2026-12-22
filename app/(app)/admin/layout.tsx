import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/data/auth";
import { AdminTabs } from "./AdminTabs";

// Staff-only area. This layout only decides what renders; every admin read and
// action re-checks requireStaff() in the data layer.
export const metadata = { title: "Admin" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user?.isStaff) notFound();

  return (
    <div className="max-w-[960px] space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Admin</h1>
        <p className="mt-1 text-sm text-muted">Review what members submit before it goes live.</p>
      </header>
      <AdminTabs />
      {children}
    </div>
  );
}
