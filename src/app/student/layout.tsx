import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { NavLink } from "@/components/shell/nav-link";
import { SignOutButton } from "@/components/client/role-switcher";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (session.role !== "student") redirect("/");

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div>
            <p className="text-xs text-muted-foreground">Student portal</p>
            <p className="font-semibold">{session.fullName} <span className="font-mono text-sm font-normal text-muted-foreground">{session.studentNumber}</span></p>
          </div>
          <SignOutButton />
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2 pb-2">
          <NavLink href="/student" exact>Overview</NavLink>
          <NavLink href="/student/assessments">Assessments</NavLink>
          <NavLink href="/student/fees">Fees</NavLink>
          <NavLink href="/student/results">Results</NavLink>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}
