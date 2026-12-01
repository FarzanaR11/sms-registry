import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { getAssessmentRoster } from "@/lib/services/assessments";
import { fmtBytes, fmtDateTime, relative } from "@/lib/utils";
import { PageHeader, Stat } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD, EmptyRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { LateBadge, OnTimeBadge, PublishedBadge, StatusBadge } from "@/components/badges";
import { CloseAssessmentButton } from "@/components/client/assessment-forms";
import { GradeCell } from "@/components/client/grade-cell";

export default async function AssessmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getAssessmentRoster(id);
  if (!data) notFound();
  const { assessment: a, rows } = data;
  const past = a.deadline.getTime() < Date.now();
  const submitted = rows.filter((r) => r.submission);
  const late = submitted.filter((r) => r.submission!.isLate);
  const graded = rows.filter((r) => r.grade);
  const missing = rows.filter((r) => !r.submission && r.student.status === "ENROLLED");

  return (
    <>
      <PageHeader
        title={a.title}
        description={
          <span>
            {a.module.code} · {a.module.title} · {a.module.programme.name}
            <br />
            Deadline <strong>{fmtDateTime(a.deadline)}</strong> ({relative(a.deadline)})
            {a.closedAt && <> · <Badge tone="gray">Closed {fmtDateTime(a.closedAt)}</Badge></>}
          </span>
        }
        actions={<CloseAssessmentButton id={a.id} closed={!!a.closedAt} />}
      />
      {a.description && <p className="mb-6 max-w-3xl text-sm text-muted-foreground">{a.description}</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Submitted" value={`${submitted.length}/${rows.length}`} />
        <Stat label="Late" value={late.length} tone={late.length ? "danger" : "default"} />
        <Stat label={past ? "Not submitted" : "Yet to submit"} value={missing.length} tone={past && missing.length ? "warning" : "default"} />
        <Stat label="Graded" value={`${graded.length}/${rows.length}`} />
      </div>

      <Card className="mt-6">
        <Table>
          <THead><TR><TH>Student</TH><TH>Submission</TH><TH>File</TH><TH>Mark &amp; classification</TH><TH>Results</TH></TR></THead>
          <TBody>
            {rows.length === 0 && <EmptyRow colSpan={5}>No students on this programme.</EmptyRow>}
            {rows.map((r) => (
              <TR key={r.student.id} className={r.submission?.isLate ? "bg-red-50/50" : undefined}>
                <TD>
                  <Link href={`/staff/students/${r.student.id}`} className="font-medium hover:underline">{r.student.fullName}</Link>
                  <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                    {r.student.studentNumber}
                    {r.student.status !== "ENROLLED" && <StatusBadge status={r.student.status} />}
                  </div>
                </TD>
                <TD>
                  {r.submission ? (
                    <div className="space-y-1">
                      {r.submission.isLate ? <LateBadge /> : <OnTimeBadge />}
                      <div className="text-xs text-muted-foreground">
                        {fmtDateTime(r.submission.submittedAt)}
                        {r.submission.attempt > 1 && ` · attempt ${r.submission.attempt}`}
                      </div>
                    </div>
                  ) : past ? (
                    <Badge tone="amber">Not submitted</Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">Awaiting</span>
                  )}
                </TD>
                <TD>
                  {r.submission && (
                    <a href={`/api/submissions/${r.submission.id}/file`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                      <Download className="size-3" /> <span className="max-w-40 truncate">{r.submission.originalName}</span>
                      <span className="text-xs text-muted-foreground">({fmtBytes(r.submission.sizeBytes)})</span>
                    </a>
                  )}
                </TD>
                <TD>
                  <GradeCell studentId={r.student.id} assessmentId={a.id} initialMark={r.grade?.mark ?? null} published={r.published} />
                </TD>
                <TD><PublishedBadge published={r.published} /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">
        A mark saves when you leave the field or press Enter. Clear the field to remove a mark. You can grade a non-submission (for example 0) if needed.
        Students see marks only after their results are published, which you control on the Results page.
      </p>
    </>
  );
}
