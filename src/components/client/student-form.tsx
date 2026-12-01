"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import { Field, Input, Select } from "../ui/input";
import { ENROLMENT_STATUSES, STATUS_LABEL, formatBDT } from "@/lib/domain/rules";
import { callApi } from "./api-client";
import { FormAlert } from "./form-alert";

type Programme = { id: string; code: string; name: string; annualFee: string; durationYears: number };

export type StudentFormValues = {
  fullName: string;
  email: string;
  dateOfBirth: string;
  programmeId: string;
  academicYear: string;
  yearOfStudy: number;
  status: (typeof ENROLMENT_STATUSES)[number];
};

export function StudentForm({
  programmes,
  initial,
  studentId,
  defaultAcademicYear,
  defaultFeeDueDate,
  hasFeeCharges,
}: {
  programmes: Programme[];
  initial?: StudentFormValues;
  studentId?: string;
  defaultAcademicYear: string;
  defaultFeeDueDate: string;
  hasFeeCharges?: boolean;
}) {
  const router = useRouter();
  const isEdit = !!studentId;
  const [v, setV] = useState<StudentFormValues>(
    initial ?? {
      fullName: "",
      email: "",
      dateOfBirth: "",
      programmeId: programmes[0]?.id ?? "",
      academicYear: defaultAcademicYear,
      yearOfStudy: 1,
      status: "ENROLLED",
    },
  );
  const [assignFee, setAssignFee] = useState(true);
  const [feeDueDate, setFeeDueDate] = useState(defaultFeeDueDate);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const programme = useMemo(() => programmes.find((p) => p.id === v.programmeId), [programmes, v.programmeId]);
  const set = <K extends keyof StudentFormValues>(k: K, val: StudentFormValues[K]) => setV((p) => ({ ...p, [k]: val }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    const body = isEdit ? v : { ...v, assignFee, feeDueDate: assignFee ? feeDueDate : undefined };
    const r = await callApi<{ id: string }>(isEdit ? `/api/students/${studentId}` : "/api/students", {
      method: isEdit ? "PATCH" : "POST",
      json: body,
    });
    setBusy(false);
    if (!r.ok) {
      setError(r.error.message);
      setFields(r.error.fields ?? {});
      return;
    }
    router.push(`/staff/students/${r.data.id}`);
    router.refresh();
  }

  const statusChangeWarning =
    isEdit && initial && v.status !== initial.status && (v.status === "WITHDRAWN" || v.status === "DEFERRED")
      ? `Marking this student ${STATUS_LABEL[v.status].toLowerCase()} stops them submitting coursework. Fees and results are kept; any outstanding balance remains owed.`
      : null;

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <FormAlert error={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="fullName" error={fields.fullName}>
          <Input id="fullName" value={v.fullName} onChange={(e) => set("fullName", e.target.value)} aria-invalid={!!fields.fullName} autoComplete="off" required />
        </Field>
        <Field label="Email" htmlFor="email" error={fields.email}>
          <Input id="email" type="email" value={v.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!fields.email} autoComplete="off" required />
        </Field>
        <Field label="Date of birth" htmlFor="dateOfBirth" error={fields.dateOfBirth}>
          <Input id="dateOfBirth" type="date" value={v.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} aria-invalid={!!fields.dateOfBirth} required />
        </Field>
        <Field label="Enrolment status" htmlFor="status" error={fields.status}>
          <Select id="status" value={v.status} onChange={(e) => set("status", e.target.value as StudentFormValues["status"])}>
            {ENROLMENT_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </Select>
        </Field>
        <Field
          label="Programme"
          htmlFor="programmeId"
          error={fields.programmeId}
          hint={
            isEdit && hasFeeCharges && initial && v.programmeId !== initial.programmeId
              ? "Existing fee charges keep their original amount. Assign a new fee if the transfer changes what is owed."
              : programme
                ? `${programme.durationYears}-year programme · ${formatBDT(programme.annualFee)} per year`
                : undefined
          }
        >
          <Select id="programmeId" value={v.programmeId} onChange={(e) => set("programmeId", e.target.value)}>
            {programmes.map((p) => (
              <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Academic year" htmlFor="academicYear" error={fields.academicYear} hint="e.g. 2026/27">
            <Input id="academicYear" value={v.academicYear} onChange={(e) => set("academicYear", e.target.value)} aria-invalid={!!fields.academicYear} placeholder="2026/27" />
          </Field>
          <Field label="Year of study" htmlFor="yearOfStudy" error={fields.yearOfStudy}>
            <Select id="yearOfStudy" value={v.yearOfStudy} onChange={(e) => set("yearOfStudy", Number(e.target.value))}>
              {Array.from({ length: programme?.durationYears ?? 1 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>Year {n}</option>
              ))}
            </Select>
          </Field>
        </div>
      </div>

      {statusChangeWarning && <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{statusChangeWarning}</p>}

      {!isEdit && (
        <fieldset className="rounded-md border border-border p-4">
          <legend className="px-1 text-sm font-medium">Tuition fee</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={assignFee} onChange={(e) => setAssignFee(e.target.checked)} className="size-4 accent-[var(--color-primary)]" />
            Charge {programme ? formatBDT(programme.annualFee) : "the programme fee"} for {v.academicYear || "this academic year"}
          </label>
          {assignFee && (
            <Field label="Due date" htmlFor="feeDueDate" error={fields.feeDueDate} className="mt-3 max-w-xs">
              <Input id="feeDueDate" type="date" value={feeDueDate} onChange={(e) => setFeeDueDate(e.target.value)} />
            </Field>
          )}
        </fieldset>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : isEdit ? "Save changes" : "Enrol student"}</Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
      </div>
      {!isEdit && <p className="text-xs text-muted-foreground">A Student ID (SMS-YYYY-NNNN) is issued automatically and cannot be changed.</p>}
    </form>
  );
}
