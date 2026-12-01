"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import { Field, Input, Select } from "../ui/input";
import { formatBDT } from "@/lib/domain/rules";
import { callApi } from "./api-client";
import { FormAlert } from "./form-alert";

export function RecordPaymentForm({ studentId, today, balance }: { studentId: string; today: string; balance: string }) {
  const router = useRouter();
  const empty = { amount: "", paidOn: today, reference: "", method: "BANK_TRANSFER", note: "" };
  const [v, setV] = useState(empty);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const willOverpay = Number(v.amount.replace(/,/g, "")) > Number(balance) && Number(balance) >= 0 && v.amount !== "";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    setFields({});
    const r = await callApi<{ account: { balance: string } }>(`/api/students/${studentId}/payments`, {
      json: { ...v, note: v.note || undefined },
    });
    setBusy(false);
    if (!r.ok) {
      setError(r.error.message);
      setFields(r.error.fields ?? {});
      return;
    }
    setSuccess(`Payment recorded. New balance: ${formatBDT(r.data.account.balance)}`);
    setV(empty);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount (৳)" htmlFor="pay-amount" error={fields.amount}>
          <Input id="pay-amount" inputMode="decimal" placeholder="25000" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} aria-invalid={!!fields.amount} />
        </Field>
        <Field label="Date paid" htmlFor="pay-date" error={fields.paidOn}>
          <Input id="pay-date" type="date" max={today} value={v.paidOn} onChange={(e) => setV({ ...v, paidOn: e.target.value })} aria-invalid={!!fields.paidOn} />
        </Field>
        <Field label="Reference no." htmlFor="pay-ref" error={fields.reference} hint="Bank / bKash / receipt reference">
          <Input id="pay-ref" placeholder="TRX-123456" value={v.reference} onChange={(e) => setV({ ...v, reference: e.target.value })} aria-invalid={!!fields.reference} />
        </Field>
        <Field label="Method" htmlFor="pay-method">
          <Select id="pay-method" value={v.method} onChange={(e) => setV({ ...v, method: e.target.value })}>
            <option value="BANK_TRANSFER">Bank transfer</option>
            <option value="MOBILE_BANKING">Mobile banking (bKash/Nagad)</option>
            <option value="CARD">Card</option>
            <option value="CASH">Cash</option>
          </Select>
        </Field>
      </div>
      <Field label="Note (optional)" htmlFor="pay-note">
        <Input id="pay-note" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
      </Field>
      {willOverpay && (
        <p className="text-xs text-amber-800">This is more than the outstanding balance — the difference will show as credit.</p>
      )}
      <FormAlert error={error} success={success} />
      <Button type="submit" disabled={busy}>{busy ? "Recording…" : "Record payment"}</Button>
    </form>
  );
}

export function AssignFeeForm({
  studentId,
  programmeFee,
  defaultAcademicYear,
  defaultDueDate,
}: {
  studentId: string;
  programmeFee: string;
  defaultAcademicYear: string;
  defaultDueDate: string;
}) {
  const router = useRouter();
  const [v, setV] = useState({ academicYear: defaultAcademicYear, amount: programmeFee, dueDate: defaultDueDate, description: "" });
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    setFields({});
    const r = await callApi(`/api/students/${studentId}/fees`, { json: { ...v, description: v.description || undefined } });
    setBusy(false);
    if (!r.ok) {
      setError(r.error.message);
      setFields(r.error.fields ?? {});
      return;
    }
    setSuccess("Fee assigned.");
    router.refresh();
  }

  const discounted = Number(v.amount) < Number(programmeFee);

  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Academic year" htmlFor="fee-year" error={fields.academicYear}>
          <Input id="fee-year" value={v.academicYear} onChange={(e) => setV({ ...v, academicYear: e.target.value })} />
        </Field>
        <Field label="Amount (৳)" htmlFor="fee-amount" error={fields.amount} hint={`Programme fee ${formatBDT(programmeFee)}`}>
          <Input id="fee-amount" inputMode="decimal" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} />
        </Field>
        <Field label="Due date" htmlFor="fee-due" error={fields.dueDate}>
          <Input id="fee-due" type="date" value={v.dueDate} onChange={(e) => setV({ ...v, dueDate: e.target.value })} />
        </Field>
      </div>
      {discounted && (
        <Field label="Reason for adjusted amount" htmlFor="fee-desc" hint="e.g. 50% merit scholarship">
          <Input id="fee-desc" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
        </Field>
      )}
      <FormAlert error={error} success={success} />
      <Button type="submit" variant="outline" disabled={busy}>{busy ? "Assigning…" : "Assign fee"}</Button>
    </form>
  );
}
