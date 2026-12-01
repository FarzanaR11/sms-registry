import { Lock } from "lucide-react";
import { studentPageSession } from "@/lib/session";
import { getStudentResults } from "@/lib/services/grades";
import { fmtDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ClassificationBadge } from "@/components/badges";

export const metadata = { title: "My results" };

export default async function StudentResults() {
  const session = await studentPageSession();
  // Server-side gate: if results are withheld, no marks are ever loaded into this page.
  const r = await getStudentResults(session.studentId);

  if (!r.published) {
    return (
      <>
        <PageHeader title="Results" />
        <Card>
          <CardContent className="flex flex-col items-center py-14 text-center">
            <Lock className="size-10 text-muted-foreground" />
            <h2 className="mt-4 text-lg font-semibold">Results not yet released</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Your marksheet will appear here once the Registry publishes it. You don&apos;t need to do anything. If you think there&apos;s a problem, please contact the Registry office.
            </p>
          </CardContent>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Marksheet" description={`Published ${fmtDateTime(r.publishedAt)}`} />
      <Card>
        <Table>
          <THead><TR><TH>Module</TH><TH>Assessment</TH><TH className="text-right">Mark</TH><TH>Classification</TH></TR></THead>
          <TBody>
            {r.rows.map((row) => (
              <TR key={row.id}>
                <TD>{row.moduleCode} <span className="text-xs text-muted-foreground">{row.moduleTitle}</span></TD>
                <TD>{row.assessmentTitle}</TD>
                <TD className="text-right font-medium tabular">{row.mark}</TD>
                <TD><ClassificationBadge classification={row.classification} /></TD>
              </TR>
            ))}
            {r.average !== null && (
              <TR className="bg-muted/40 font-medium">
                <TD colSpan={2}>Average</TD>
                <TD className="text-right tabular">{r.average}</TD>
                <TD><ClassificationBadge classification={r.overall} /></TD>
              </TR>
            )}
          </TBody>
        </Table>
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">Classification: Distinction ≥ 70 · Merit ≥ 60 · Pass ≥ 40 · below 40 Fail.</p>
    </>
  );
}
