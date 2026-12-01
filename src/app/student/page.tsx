import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { studentPageSession } from "@/lib/session";
import { getStudentDetail } from "@/lib/services/students";
import { listAssessmentsForStudent } from "@/lib/services/assessments";
import { getStudentResults } from "@/lib/services/grades";
import { formatBDT } from "@/lib/domain/rules";
import { fmtDate, fmtDateTime, relative } from "@/lib/utils";
import { PageHeader, Stat } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/badges";

export const metadata = { title: "My overview" };

export default async function StudentHome() {
  const session = await studentPageSession();
  const [s, a, results] = await Promise.all([
    getStudentDetail(session.studentId),
    listAssessmentsForStudent(session.studentId),
    getStudentResults(session.studentId),
  ]);
  if (!s) return null;
  const now = Date.now();
  const due = a.assessments.filter((x) => !x.submission && !x.closedAt && x.deadline.getTime() > now);

  return (
    <>
      <PageHeader title={`Hello, ${s.fullName.split(" ")[0]}`} description={<span className="flex items-center gap-2">{s.programme.name} · {s.academicYear} · Year {s.yearOfStudy} <StatusBadge status={s.status} /></span>} />

      {s.account.isOverdue && (
        <Link href="/student/fees" className="mb-6 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 hover:bg-red-100">
          You have an overdue balance of <strong>{formatBDT(s.account.overdueAmount)}</strong> (due {fmtDate(s.account.oldestOverdueDueDate)}). Please contact the Finance office.
          <ArrowRight className="ml-auto size-4" />
        </Link>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat
          label={s.account.inCredit ? "Credit" : "Balance"}
          value={s.account.inCredit ? formatBDT(-Number(s.account.balance)) : formatBDT(s.account.balance)}
          tone={s.account.isOverdue ? "danger" : Number(s.account.balance) > 0 ? "warning" : "default"}
        />
        <Stat label="Assessments to submit" value={due.length} />
        <Stat label="Results" value={results.published ? "Published" : "Not yet released"} />
      </div>

      <Card className="mt-6">
        <CardHeader><CardTitle>Upcoming deadlines</CardTitle></CardHeader>
        <CardContent>
          {due.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing due. You&apos;re up to date.</p>
          ) : (
            <ul className="divide-y divide-border">
              {due.map((x) => (
                <li key={x.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium">{x.title}</p>
                    <p className="text-xs text-muted-foreground">{x.module.code} · {fmtDateTime(x.deadline)}</p>
                  </div>
                  <Link href="/student/assessments" className="text-sm text-primary hover:underline">{relative(x.deadline)}</Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
