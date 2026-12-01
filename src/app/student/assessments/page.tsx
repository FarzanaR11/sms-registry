import { Download } from "lucide-react";
import { studentPageSession } from "@/lib/session";
import { listAssessmentsForStudent } from "@/lib/services/assessments";
import { STATUS_LABEL } from "@/lib/domain/rules";
import { fmtBytes, fmtDateTime, relative } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LateBadge, OnTimeBadge } from "@/components/badges";
import { UploadForm } from "@/components/client/upload-form";

export const metadata = { title: "My assessments" };

export default async function StudentAssessments() {
  const session = await studentPageSession();
  const { assessments, canSubmit, student } = await listAssessmentsForStudent(session.studentId);
  const now = Date.now();

  return (
    <>
      <PageHeader title="Assessments" description="Upload your work as a PDF or Word document. You can resubmit as many times as you like before the deadline." />
      {!canSubmit && (
        <p className="mb-6 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your enrolment status is <strong>{STATUS_LABEL[student.status]}</strong>, so you can&apos;t submit coursework. Contact the Registry if this is wrong.
        </p>
      )}
      {assessments.length === 0 && <p className="text-sm text-muted-foreground">No assessments have been set for your programme yet.</p>}
      <div className="space-y-4">
        {assessments.map((a) => {
          const past = a.deadline.getTime() < now;
          const closed = !!a.closedAt;
          const sub = a.submission;
          const canUpload = canSubmit && !closed && !(past && sub);
          return (
            <Card key={a.id} className={sub?.isLate ? "border-red-200" : undefined}>
              <CardContent className="pt-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{a.module.code} · {a.module.title}</p>
                    <h3 className="text-base font-semibold">{a.title}</h3>
                    {a.description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{a.description}</p>}
                  </div>
                  <div className="text-right text-sm">
                    <p className={past ? "font-medium text-danger" : "font-medium"}>Due {fmtDateTime(a.deadline)}</p>
                    <p className="text-xs text-muted-foreground">{past ? `Deadline passed ${relative(a.deadline)}` : relative(a.deadline)}</p>
                    <div className="mt-1">
                      {closed ? <Badge tone="gray">Closed</Badge> : sub ? (sub.isLate ? <LateBadge /> : <OnTimeBadge />) : past ? <Badge tone="amber">Not submitted, late submission still possible</Badge> : <Badge tone="blue">Open</Badge>}
                    </div>
                  </div>
                </div>

                {sub && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 rounded-md bg-muted px-3 py-2 text-sm">
                    <span>Your submission:</span>
                    <a href={`/api/submissions/${sub.id}/file`} className="inline-flex items-center gap-1 text-primary hover:underline">
                      <Download className="size-3" /> {sub.originalName}
                    </a>
                    <span className="text-xs text-muted-foreground">
                      {fmtBytes(sub.sizeBytes)} · {fmtDateTime(sub.submittedAt)}{sub.attempt > 1 && ` · attempt ${sub.attempt}`}
                    </span>
                  </div>
                )}

                <div className="mt-4">
                  {canUpload ? (
                    <UploadForm assessmentId={a.id} isResubmission={!!sub} pastDeadline={past} />
                  ) : closed ? (
                    <p className="text-sm text-muted-foreground">This assessment is closed to submissions.</p>
                  ) : past && sub ? (
                    <p className="text-sm text-muted-foreground">The deadline has passed. Your submission above is final.</p>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
