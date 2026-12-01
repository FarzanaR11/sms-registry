import Link from "next/link";
import { listAssessmentsForStaff, listModules } from "@/lib/services/assessments";
import { dhakaDateString } from "@/lib/domain/rules";
import { fmtDateTime, relative } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD, EmptyRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CreateAssessmentForm } from "@/components/client/assessment-forms";

export const metadata = { title: "Assessments" };

function stateOf(a: { deadline: Date; closedAt: Date | null }) {
  if (a.closedAt) return <Badge tone="gray">Closed</Badge>;
  if (a.deadline.getTime() < Date.now()) return <Badge tone="amber">Past deadline. Late submissions accepted</Badge>;
  return <Badge tone="green">Open</Badge>;
}

export default async function AssessmentsPage() {
  const [assessments, modules] = await Promise.all([listAssessmentsForStaff(), listModules()]);
  const twoWeeks = new Date(Date.now() + 14 * 86_400_000);
  const defaultDeadline = `${dhakaDateString(twoWeeks)}T23:59`;

  return (
    <>
      <PageHeader title="Assessments" description="Create assessments, track submissions and enter marks." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <Table>
            <THead><TR><TH>Assessment</TH><TH>Deadline (Dhaka)</TH><TH>State</TH><TH className="text-right">Submitted</TH><TH className="text-right">Graded</TH></TR></THead>
            <TBody>
              {assessments.length === 0 && <EmptyRow colSpan={5}>No assessments yet.</EmptyRow>}
              {assessments.map((a) => (
                <TR key={a.id}>
                  <TD>
                    <Link href={`/staff/assessments/${a.id}`} className="font-medium hover:underline">{a.title}</Link>
                    <div className="text-xs text-muted-foreground">{a.module.code} · {a.module.title} · {a.module.programme.code}</div>
                  </TD>
                  <TD className="text-xs">
                    {fmtDateTime(a.deadline)}
                    <div className="text-muted-foreground">{relative(a.deadline)}</div>
                  </TD>
                  <TD>{stateOf(a)}</TD>
                  <TD className="text-right tabular">
                    {a.submittedCount}/{a.cohortSize}
                    {a.lateCount > 0 && <div className="text-xs text-danger">{a.lateCount} late</div>}
                  </TD>
                  <TD className="text-right tabular">{a.gradedCount}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
        <Card className="self-start">
          <CardHeader><CardTitle>New assessment</CardTitle></CardHeader>
          <CardContent><CreateAssessmentForm modules={modules} defaultDeadline={defaultDeadline} /></CardContent>
        </Card>
      </div>
    </>
  );
}
