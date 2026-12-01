import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, Pencil } from "lucide-react";
import { getStudentDetail } from "@/lib/services/students";
import { getMarksheet } from "@/lib/services/grades";
import { currentAcademicYear, dhakaDateString, dhakaToday, formatBDT, canSubmitCoursework } from "@/lib/domain/rules";
import { fmtBytes, fmtDate, fmtDateTime } from "@/lib/utils";
import { PageHeader, Stat } from "@/components/shell/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD, EmptyRow } from "@/components/ui/table";
import { ClassificationBadge, LateBadge, OnTimeBadge, OverdueBadge, PublishedBadge, StatusBadge } from "@/components/badges";
import { buttonVariants } from "@/components/ui/button";
import { AssignFeeForm, RecordPaymentForm } from "@/components/client/fee-forms";
import { ReleaseToggle } from "@/components/client/release-toggle";

const METHOD_LABEL = { BANK_TRANSFER: "Bank transfer", MOBILE_BANKING: "Mobile banking", CARD: "Card", CASH: "Cash" } as const;

export default async function StudentProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getStudentDetail(id);
  if (!s) notFound();
  const sheet = await getMarksheet(id);
  const a = s.account;
  const published = s.resultRelease?.published ?? false;
  const today = dhakaDateString(new Date());
  const yearCharged = new Set(s.feeCharges.map((c) => c.academicYear));
  const nextYear = yearCharged.has(currentAcademicYear()) ? null : currentAcademicYear();

  return (
    <>
      <PageHeader
        title={s.fullName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{s.studentNumber}</span> · <StatusBadge status={s.status} />
            <span>· since {fmtDate(s.statusChangedAt)}</span>
          </span>
        }
        actions={<Link href={`/staff/students/${s.id}/edit`} className={buttonVariants({ variant: "outline" })}><Pencil /> Edit / change status</Link>}
      />

      {!canSubmitCoursework(s.status) && (
        <p className="mb-4 rounded-md border border-border bg-muted px-4 py-2 text-sm text-muted-foreground">
          This student is <strong>{s.status.toLowerCase()}</strong>, so coursework submission is disabled. Fees, submissions and grades are kept on record.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Record</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Email</dt><dd className="break-all">{s.email}</dd>
              <dt className="text-muted-foreground">Date of birth</dt><dd>{fmtDate(s.dateOfBirth)}</dd>
              <dt className="text-muted-foreground">Programme</dt><dd>{s.programme.code} — {s.programme.name}</dd>
              <dt className="text-muted-foreground">Session</dt><dd>{s.academicYear} · Year {s.yearOfStudy} of {s.programme.durationYears}</dd>
              <dt className="text-muted-foreground">Enrolled</dt><dd>{fmtDate(s.createdAt)}</dd>
            </dl>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3 lg:col-span-2">
          <Stat label="Total charged" value={formatBDT(a.totalCharged)} />
          <Stat label="Total paid" value={formatBDT(a.totalPaid)} />
          <Stat
            label={a.inCredit ? "Credit" : "Outstanding balance"}
            value={a.inCredit ? formatBDT(-Number(a.balance)) : formatBDT(a.balance)}
            tone={a.isOverdue ? "danger" : Number(a.balance) > 0 ? "warning" : "default"}
            sub={Number(a.balance) > 0 && !a.isOverdue ? "Not yet due" : a.inCredit ? "Overpaid. Carried forward" : undefined}
          />
          <Stat
            label="Overdue"
            value={a.isOverdue ? formatBDT(a.overdueAmount) : "None"}
            tone={a.isOverdue ? "danger" : "default"}
            sub={a.isOverdue ? <OverdueBadge days={a.daysOverdue} /> : undefined}
          />
        </div>
      </div>

      {/* ------------------------------ Fees ------------------------------ */}
      <h2 className="mt-10 mb-3 text-lg font-semibold">Fees &amp; payments</h2>
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Ledger</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <THead><TR><TH>Date</TH><TH>Item</TH><TH className="text-right">Charge</TH><TH className="text-right">Payment</TH></TR></THead>
              <TBody>
                {s.feeCharges.length === 0 && s.payments.length === 0 && <EmptyRow colSpan={4}>No fees assigned yet.</EmptyRow>}
                {s.feeCharges.map((c) => (
                  <TR key={c.id}>
                    <TD className="text-xs">due {fmtDate(c.dueDate)}</TD>
                    <TD>{c.description}</TD>
                    <TD className="text-right tabular">{formatBDT(c.amount)}</TD>
                    <TD />
                  </TR>
                ))}
                {s.payments.map((p) => (
                  <TR key={p.id}>
                    <TD className="text-xs">{fmtDate(p.paidOn)}</TD>
                    <TD>
                      {METHOD_LABEL[p.method]} <span className="font-mono text-xs text-muted-foreground">{p.reference}</span>
                      {p.note && <div className="text-xs text-muted-foreground">{p.note}</div>}
                    </TD>
                    <TD />
                    <TD className="text-right text-success tabular">{formatBDT(p.amount)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Record a payment</CardTitle></CardHeader>
            <CardContent>
              {s.feeCharges.length === 0 ? (
                <p className="text-sm text-muted-foreground">Assign a fee before recording payments.</p>
              ) : (
                <RecordPaymentForm studentId={s.id} today={today} balance={a.balance} />
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Assign a fee</CardTitle>
              <CardDescription>One tuition charge per academic year. The amount defaults to the programme fee.</CardDescription>
            </CardHeader>
            <CardContent>
              <AssignFeeForm
                studentId={s.id}
                programmeFee={s.programme.annualFee.toFixed(2)}
                defaultAcademicYear={nextYear ?? ""}
                defaultDueDate={new Date(dhakaToday().getTime() + 30 * 86_400_000).toISOString().slice(0, 10)}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* --------------------------- Submissions -------------------------- */}
      <h2 className="mt-10 mb-3 text-lg font-semibold">Submissions</h2>
      <Card>
        <Table>
          <THead><TR><TH>Assessment</TH><TH>Submitted</TH><TH>Timing</TH><TH>Attempt</TH><TH>File</TH></TR></THead>
          <TBody>
            {s.submissions.length === 0 && <EmptyRow colSpan={5}>No submissions yet.</EmptyRow>}
            {s.submissions.map((sub) => (
              <TR key={sub.id}>
                <TD>
                  <Link href={`/staff/assessments/${sub.assessmentId}`} className="font-medium hover:underline">{sub.assessment.title}</Link>
                  <div className="text-xs text-muted-foreground">{sub.assessment.module.code} · due {fmtDateTime(sub.assessment.deadline)}</div>
                </TD>
                <TD className="text-xs">{fmtDateTime(sub.submittedAt)}</TD>
                <TD>{sub.isLate ? <LateBadge /> : <OnTimeBadge />}</TD>
                <TD className="tabular">{sub.attempt}</TD>
                <TD>
                  <a href={`/api/submissions/${sub.id}/file`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                    <Download className="size-3" /> {sub.originalName}
                  </a>
                  <span className="ml-1 text-xs text-muted-foreground">({fmtBytes(sub.sizeBytes)})</span>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>

      {/* ----------------------------- Results ---------------------------- */}
      <div className="mt-10 mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 text-lg font-semibold">Marksheet <PublishedBadge published={published} /></h2>
        <ReleaseToggle
          studentId={s.id}
          published={published}
          withheldReason={s.resultRelease?.withheldReason ?? null}
          gradedCount={sheet.rows.length}
          isOverdue={a.isOverdue}
        />
      </div>
      {!published && s.resultRelease?.withheldReason && (
        <p className="mb-3 text-sm text-amber-800">Withheld: {s.resultRelease.withheldReason}</p>
      )}
      <Card>
        <Table>
          <THead><TR><TH>Module</TH><TH>Assessment</TH><TH className="text-right">Mark</TH><TH>Classification</TH></TR></THead>
          <TBody>
            {sheet.rows.length === 0 && <EmptyRow colSpan={4}>No grades entered yet. Enter marks from an assessment&apos;s marking page.</EmptyRow>}
            {sheet.rows.map((r) => (
              <TR key={r.id}>
                <TD>{r.moduleCode} <span className="text-xs text-muted-foreground">{r.moduleTitle}</span></TD>
                <TD><Link href={`/staff/assessments/${r.assessmentId}`} className="hover:underline">{r.assessmentTitle}</Link></TD>
                <TD className="text-right font-medium tabular">{r.mark}</TD>
                <TD><ClassificationBadge classification={r.classification} /></TD>
              </TR>
            ))}
            {sheet.average !== null && (
              <TR className="bg-muted/40 font-medium">
                <TD colSpan={2}>Average</TD>
                <TD className="text-right tabular">{sheet.average}</TD>
                <TD><ClassificationBadge classification={sheet.overall} /></TD>
              </TR>
            )}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
