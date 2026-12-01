import Link from "next/link";
import { Plus } from "lucide-react";
import { listProgrammes, listStudents } from "@/lib/services/students";
import { studentQuerySchema } from "@/lib/validation";
import { PageHeader } from "@/components/shell/page-header";
import { StudentFilters } from "@/components/client/student-filters";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD, EmptyRow } from "@/components/ui/table";
import { Balance, OverdueBadge, StatusBadge } from "@/components/badges";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Students" };

export default async function StudentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const parsed = studentQuerySchema.safeParse(Object.fromEntries(Object.entries(raw).filter(([, v]) => v)));
  const filter = parsed.success ? parsed.data : {};
  const [students, programmes] = await Promise.all([listStudents(filter), listProgrammes()]);

  return (
    <>
      <PageHeader
        title="Students"
        description={`${students.length} ${students.length === 1 ? "record" : "records"}`}
        actions={<Link href="/staff/students/new" className={buttonVariants()}><Plus /> Enrol student</Link>}
      />
      <StudentFilters programmes={programmes} />
      <Card className="mt-4">
        <Table>
          <THead>
            <TR><TH>Student ID</TH><TH>Name</TH><TH>Programme</TH><TH>Year</TH><TH>Status</TH><TH className="text-right">Balance</TH></TR>
          </THead>
          <TBody>
            {students.length === 0 && <EmptyRow colSpan={6}>No students match these filters.</EmptyRow>}
            {students.map((s) => (
              <TR key={s.id}>
                <TD className="font-mono text-xs"><Link href={`/staff/students/${s.id}`} className="hover:underline">{s.studentNumber}</Link></TD>
                <TD>
                  <Link href={`/staff/students/${s.id}`} className="font-medium hover:underline">{s.fullName}</Link>
                  <div className="text-xs text-muted-foreground">{s.email}</div>
                </TD>
                <TD><span title={s.programme.name}>{s.programme.code}</span></TD>
                <TD className="text-xs text-muted-foreground">{s.academicYear} · Y{s.yearOfStudy}</TD>
                <TD><StatusBadge status={s.status} /></TD>
                <TD className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    {s.account.isOverdue && <OverdueBadge days={s.account.daysOverdue} />}
                    <Balance balance={s.account.balance} isOverdue={s.account.isOverdue} />
                  </div>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
