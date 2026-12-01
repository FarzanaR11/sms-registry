import { redirect } from "next/navigation";
import { BookOpenCheck, LayoutDashboard, Users, Wallet, ClipboardList } from "lucide-react";
import { getSession } from "@/lib/session";
import { NavLink } from "@/components/shell/nav-link";
import { SignOutButton } from "@/components/client/role-switcher";
import { DemoResetButton } from "@/components/client/demo-reset";
import { isDemoMode } from "@/lib/demo/mode";

export const dynamic = "force-dynamic";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (session.role !== "staff") redirect("/");

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-card p-4 md:flex">
        <div className="mb-6 px-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Registry</p>
          <p className="font-semibold">Staff console</p>
        </div>
        <nav className="flex flex-col gap-1">
          <NavLink href="/staff" exact><LayoutDashboard /> Dashboard</NavLink>
          <NavLink href="/staff/students"><Users /> Students</NavLink>
          <NavLink href="/staff/fees"><Wallet /> Fees &amp; payments</NavLink>
          <NavLink href="/staff/assessments"><ClipboardList /> Assessments</NavLink>
          <NavLink href="/staff/results"><BookOpenCheck /> Results</NavLink>
        </nav>
        <div className="mt-auto space-y-1 border-t border-border pt-3">{isDemoMode() && <DemoResetButton />}<SignOutButton /></div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border bg-card px-4 py-2 md:hidden">
          <span className="font-semibold">Registry · Staff</span>
          <SignOutButton />
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b border-border bg-card px-2 py-1 md:hidden">
          <NavLink href="/staff" exact>Dashboard</NavLink>
          <NavLink href="/staff/students">Students</NavLink>
          <NavLink href="/staff/fees">Fees</NavLink>
          <NavLink href="/staff/assessments">Assessments</NavLink>
          <NavLink href="/staff/results">Results</NavLink>
        </nav>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
