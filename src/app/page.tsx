import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { RoleSwitcher } from "@/components/client/role-switcher";
import { DemoResetButton } from "@/components/client/demo-reset";
import { isDemoMode } from "@/lib/demo/mode";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getSession();
  if (session.role === "staff") redirect("/staff");
  if (session.role === "student") redirect("/student");

  const students = await prisma.student.findMany({
    orderBy: { studentNumber: "asc" },
    select: { id: true, studentNumber: true, fullName: true, status: true },
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-4 py-12">
      <p className="text-sm font-medium text-primary">Student Management System</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Registry</h1>
      <p className="mt-2 max-w-xl text-muted-foreground">
        Choose a view. This demo uses a role toggle instead of sign-in, as the brief allows. The server enforces
        the role on every page and API call.
      </p>
      <div className="mt-8">
        {students.length === 0 ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            {isDemoMode() ? (
              <>
                <span>The database is empty. Load the demo dataset to explore the system.</span>
                <DemoResetButton variant="load" />
              </>
            ) : (
              <span>No data yet. Run <code className="font-mono">npm run db:seed</code> to load demo data.</span>
            )}
          </div>
        ) : null}
        <RoleSwitcher students={students} />
        {isDemoMode() && students.length > 0 && (
          <p className="mt-6 text-xs text-muted-foreground">
            Demo environment: feel free to change anything. Staff can restore the original data at any time with <strong>Reset demo data</strong> in the staff sidebar.
          </p>
        )}
      </div>
    </main>
  );
}
