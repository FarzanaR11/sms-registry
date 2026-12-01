import { studentPageSession } from "@/lib/session";
import { getAccount } from "@/lib/services/fees";
import { formatBDT } from "@/lib/domain/rules";
import { fmtDate } from "@/lib/utils";
import { PageHeader, Stat } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD, EmptyRow } from "@/components/ui/table";
import { OverdueBadge } from "@/components/badges";

export const metadata = { title: "My fees" };

export default async function StudentFees() {
  const session = await studentPageSession();
  const { summary: a, charges, payments } = await getAccount(session.studentId);

  return (
    <>
      <PageHeader title="Fees" description="Your charges and payments. Payments are recorded by the Registry once they're received." />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Total charged" value={formatBDT(a.totalCharged)} />
        <Stat label="Total paid" value={formatBDT(a.totalPaid)} />
        <Stat
          label={a.inCredit ? "Credit" : "Balance"}
          value={a.inCredit ? formatBDT(-Number(a.balance)) : formatBDT(a.balance)}
          tone={a.isOverdue ? "danger" : Number(a.balance) > 0 ? "warning" : "default"}
          sub={a.isOverdue ? <span className="flex items-center gap-2"><OverdueBadge days={a.daysOverdue} /> {formatBDT(a.overdueAmount)} past due</span> : Number(a.balance) > 0 ? "Not yet due" : undefined}
        />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <Table>
            <THead><TR><TH>Charge</TH><TH>Due</TH><TH className="text-right">Amount</TH></TR></THead>
            <TBody>
              {charges.length === 0 && <EmptyRow colSpan={3}>No charges.</EmptyRow>}
              {charges.map((c) => (
                <TR key={c.id}><TD>{c.description}</TD><TD className="text-xs">{fmtDate(c.dueDate)}</TD><TD className="text-right tabular">{formatBDT(c.amount)}</TD></TR>
              ))}
            </TBody>
          </Table>
        </Card>
        <Card>
          <Table>
            <THead><TR><TH>Payment</TH><TH>Date</TH><TH className="text-right">Amount</TH></TR></THead>
            <TBody>
              {payments.length === 0 && <EmptyRow colSpan={3}>No payments recorded.</EmptyRow>}
              {payments.map((p) => (
                <TR key={p.id}><TD className="font-mono text-xs">{p.reference}</TD><TD className="text-xs">{fmtDate(p.paidOn)}</TD><TD className="text-right text-success tabular">{formatBDT(p.amount)}</TD></TR>
              ))}
            </TBody>
          </Table>
        </Card>
      </div>
    </>
  );
}
