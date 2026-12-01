import Link from "next/link";
import { listAccounts } from "@/lib/services/fees";
import { listProgrammes } from "@/lib/services/students";
import { formatBDT } from "@/lib/domain/rules";
import { fmtDate } from "@/lib/utils";
import { PageHeader, Stat } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD, EmptyRow } from "@/components/ui/table";
import { Balance, OverdueBadge, StatusBadge } from "@/components/badges";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const metadata = { title: "Fees & payments" };

const VIEWS = [
  { key: "all", label: "All accounts" },
  { key: "overdue", label: "Overdue" },
  { key: "outstanding", label: "Outstanding" },
  { key: "credit", label: "In credit" },
  { key: "settled", label: "Settled" },
] as const;

export default async function FeesPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view = "all" } = await searchParams;
  const [all, programmes] = await Promise.all([listAccounts(), listProgrammes()]);

  const rows = all.filter((r) => {
    const bal = Number(r.account.balance);
    if (view === "overdue") return r.account.isOverdue;
    if (view === "outstanding") return bal > 0;
    if (view === "credit") return bal < 0;
    if (view === "settled") return bal === 0;
    return true;
  });

  const overdue = all.filter((r) => r.account.isOverdue);
  const sum = (xs: string[]) => xs.reduce((s, v) => s + Number(v), 0);

  return (
    <>
      <PageHeader title="Fees & payments" description="Balances are calculated live from each student's ledger. To record a payment, open the student." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Billed" value={formatBDT(sum(all.map((r) => r.account.totalCharged)))} />
        <Stat label="Collected" value={formatBDT(sum(all.map((r) => r.account.totalPaid)))} />
        <Stat label="Outstanding" value={formatBDT(sum(all.filter((r) => Number(r.account.balance) > 0).map((r) => r.account.balance)))} tone="warning" />
        <Stat label="Overdue" value={formatBDT(sum(overdue.map((r) => r.account.overdueAmount)))} sub={`${overdue.length} students`} tone="danger" />
      </div>

      <div className="mt-6 flex flex-wrap gap-1" role="tablist">
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={v.key === "all" ? "/staff/fees" : `/staff/fees?view=${v.key}`}
            role="tab"
            aria-selected={view === v.key}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium",
              view === v.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {v.label}
          </Link>
        ))}
      </div>

      <Card className="mt-3">
        <Table>
          <THead>
            <TR><TH>Student</TH><TH>Programme</TH><TH>Status</TH><TH className="text-right">Charged</TH><TH className="text-right">Paid</TH><TH className="text-right">Balance</TH><TH>Last payment</TH></TR>
          </THead>
          <TBody>
            {rows.length === 0 && <EmptyRow colSpan={7}>No accounts in this view.</EmptyRow>}
            {rows.map((r) => (
              <TR key={r.id} className={r.account.isOverdue ? "bg-red-50/50" : undefined}>
                <TD>
                  <Link href={`/staff/students/${r.id}`} className="font-medium hover:underline">{r.fullName}</Link>
                  <div className="font-mono text-xs text-muted-foreground">{r.studentNumber}</div>
                </TD>
                <TD>{r.programme.code}</TD>
                <TD><StatusBadge status={r.status} /></TD>
                <TD className="text-right tabular">{formatBDT(r.account.totalCharged)}</TD>
                <TD className="text-right tabular">{formatBDT(r.account.totalPaid)}</TD>
                <TD className="text-right">
                  <div className="flex flex-col items-end gap-1">
                    <Balance balance={r.account.balance} isOverdue={r.account.isOverdue} />
                    {r.account.isOverdue && <OverdueBadge days={r.account.daysOverdue} />}
                    {!r.account.isOverdue && Number(r.account.balance) > 0 && <Badge tone="amber">Not yet due</Badge>}
                  </div>
                </TD>
                <TD className="text-xs text-muted-foreground">{fmtDate(r.lastPaymentOn)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>

      <h2 className="mt-10 mb-3 text-lg font-semibold">Programme fees</h2>
      <Card>
        <Table>
          <THead><TR><TH>Code</TH><TH>Programme</TH><TH>Duration</TH><TH className="text-right">Annual tuition</TH><TH className="text-right">Students</TH></TR></THead>
          <TBody>
            {programmes.map((p) => (
              <TR key={p.id}>
                <TD className="font-mono text-xs">{p.code}</TD>
                <TD>{p.name}</TD>
                <TD>{p.durationYears} {p.durationYears === 1 ? "year" : "years"}</TD>
                <TD className="text-right tabular">{formatBDT(p.annualFee)}</TD>
                <TD className="text-right tabular">{p._count.students}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
