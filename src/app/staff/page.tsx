import Link from "next/link";
import { AlertTriangle, ArrowRight, Clock, FileClock, EyeOff } from "lucide-react";
import { getDashboard } from "@/lib/services/dashboard";
import { formatBDT } from "@/lib/domain/rules";
import { fmtDate, fmtDateTime, relative } from "@/lib/utils";
import { PageHeader, Stat } from "@/components/shell/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD, EmptyRow } from "@/components/ui/table";
import { OverdueBadge, StatusBadge } from "@/components/badges";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const d = await getDashboard();

  return (
    <>
      <PageHeader title="Registry dashboard" description="What needs attention today." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Active students"
          value={d.byStatus.ENROLLED ?? 0}
          sub={`${d.totalStudents} total · ${d.byStatus.DEFERRED ?? 0} deferred · ${d.byStatus.WITHDRAWN ?? 0} withdrawn`}
        />
        <Stat label="Overdue balances" value={d.overdue.length} sub={formatBDT(d.overdueTotal) + " past due"} tone={d.overdue.length ? "danger" : "default"} />
        <Stat label="Outstanding (all)" value={formatBDT(d.outstandingTotal)} sub="Includes fees not yet due" />
        <Stat
          label="Marking backlog"
          value={d.markingBacklog}
          sub={`${d.withheldWithGrades} students graded but unpublished`}
          tone={d.markingBacklog ? "warning" : "default"}
        />
      </div>

      <Card className="mt-6 border-red-200">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2"><AlertTriangle className="size-4 text-danger" /> Overdue fee balances</CardTitle>
            <CardDescription>Students with unpaid fees past their due date, most overdue first.</CardDescription>
          </div>
          <Link href="/staff/fees?view=overdue" className="flex items-center gap-1 text-sm text-primary hover:underline">All accounts <ArrowRight className="size-3" /></Link>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <THead><TR><TH>Student</TH><TH>Programme</TH><TH>Status</TH><TH className="text-right">Overdue</TH><TH className="text-right">Total balance</TH><TH>Overdue since</TH></TR></THead>
            <TBody>
              {d.overdue.length === 0 && <EmptyRow colSpan={6}>No overdue balances. 🎉</EmptyRow>}
              {d.overdue.map((r) => (
                <TR key={r.id}>
                  <TD>
                    <Link href={`/staff/students/${r.id}`} className="font-medium hover:underline">{r.fullName}</Link>
                    <div className="font-mono text-xs text-muted-foreground">{r.studentNumber}</div>
                  </TD>
                  <TD>{r.programme.code}</TD>
                  <TD><StatusBadge status={r.status} /></TD>
                  <TD className="text-right font-semibold text-danger tabular">{formatBDT(r.account.overdueAmount)}</TD>
                  <TD className="text-right tabular">{formatBDT(r.account.balance)}</TD>
                  <TD><div className="flex items-center gap-2"><OverdueBadge days={r.account.daysOverdue} /><span className="text-xs text-muted-foreground">{fmtDate(r.account.oldestOverdueDueDate)}</span></div></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><FileClock className="size-4" /> Deadlines in the next 7 days</CardTitle>
          </CardHeader>
          <CardContent>
            {d.upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">No deadlines this week.</p>
            ) : (
              <ul className="divide-y divide-border">
                {d.upcoming.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <Link href={`/staff/assessments/${a.id}`} className="font-medium hover:underline">{a.title}</Link>
                      <p className="text-xs text-muted-foreground">{a.module.code} · {fmtDateTime(a.deadline)}</p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-medium">{relative(a.deadline)}</p>
                      <p className="text-muted-foreground">{a._count.submissions} submitted</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock className="size-4 text-danger" /> Recent late submissions</CardTitle>
          </CardHeader>
          <CardContent>
            {d.recentLate.length === 0 ? (
              <p className="text-sm text-muted-foreground">No late submissions.</p>
            ) : (
              <ul className="divide-y divide-border">
                {d.recentLate.map((s) => (
                  <li key={s.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <Link href={`/staff/students/${s.studentId}`} className="font-medium hover:underline">{s.student.fullName}</Link>
                      <p className="text-xs text-muted-foreground">{s.assessment.module.code} · {s.assessment.title}</p>
                    </div>
                    <p className="text-right text-xs text-danger">
                      {relative(s.submittedAt, s.assessment.deadline).replace(" ago", "")} late
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {d.withheldWithGrades > 0 && (
        <Link href="/staff/results" className="mt-6 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100">
          <EyeOff className="size-4" /> {d.withheldWithGrades} students have grades that have not been published yet. Review the results.
          <ArrowRight className="ml-auto size-4" />
        </Link>
      )}
    </>
  );
}
