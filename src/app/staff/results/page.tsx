import Link from "next/link";
import { listResultReleases } from "@/lib/services/grades";
import { formatBDT } from "@/lib/domain/rules";
import { fmtDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ClassificationBadge, PublishedBadge, StatusBadge } from "@/components/badges";
import { ReleaseToggle } from "@/components/client/release-toggle";

export const metadata = { title: "Results" };

export default async function ResultsPage() {
  const rows = await listResultReleases();
  const pending = rows.filter((r) => !r.published && r.gradedCount > 0).length;

  return (
    <>
      <PageHeader
        title="Results release"
        description={`Publish or withhold each student's marksheet. ${pending} graded ${pending === 1 ? "student is" : "students are"} still withheld.`}
      />
      <Card>
        <Table>
          <THead>
            <TR><TH>Student</TH><TH className="text-right">Graded</TH><TH className="text-right">Average</TH><TH>Overall</TH><TH>Fees</TH><TH>Visibility</TH><TH>Action</TH></TR>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.id}>
                <TD>
                  <Link href={`/staff/students/${r.id}`} className="font-medium hover:underline">{r.fullName}</Link>
                  <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                    {r.studentNumber} · {r.programmeCode}
                    {r.status !== "ENROLLED" && <StatusBadge status={r.status} />}
                  </div>
                </TD>
                <TD className="text-right tabular">
                  {r.gradedCount}
                  {r.failCount > 0 && <div className="text-xs text-danger">{r.failCount} fail</div>}
                </TD>
                <TD className="text-right tabular">{r.average ?? "—"}</TD>
                <TD><ClassificationBadge classification={r.overall} /></TD>
                <TD>{r.isOverdue ? <Badge tone="red">{formatBDT(r.overdueAmount)} overdue</Badge> : <span className="text-xs text-muted-foreground">OK</span>}</TD>
                <TD>
                  <PublishedBadge published={r.published} />
                  <div className="mt-1 text-xs text-muted-foreground">
                    {r.published ? fmtDateTime(r.publishedAt) : r.withheldReason ?? (r.gradedCount === 0 ? "No grades yet" : "")}
                  </div>
                </TD>
                <TD>
                  <ReleaseToggle studentId={r.id} published={r.published} withheldReason={r.withheldReason} gradedCount={r.gradedCount} isOverdue={r.isOverdue} />
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
