"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Unlock } from "lucide-react";
import { Button } from "../ui/button";
import { Field, Input, Select, Textarea } from "../ui/input";
import { callApi } from "./api-client";
import { FormAlert } from "./form-alert";

type ModuleOption = { id: string; code: string; title: string; programme: { code: string } };

export function CreateAssessmentForm({ modules, defaultDeadline }: { modules: ModuleOption[]; defaultDeadline: string }) {
  const router = useRouter();
  const empty = { title: "", moduleId: modules[0]?.id ?? "", deadline: defaultDeadline, description: "" };
  const [v, setV] = useState(empty);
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
    const r = await callApi(`/api/assessments`, { json: { ...v, description: v.description || undefined } });
    setBusy(false);
    if (!r.ok) {
      setError(r.error.message);
      setFields(r.error.fields ?? {});
      return;
    }
    setSuccess(`"${v.title}" created and open for submissions.`);
    setV(empty);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <Field label="Title" htmlFor="a-title" error={fields.title}>
        <Input id="a-title" placeholder="Coursework 1: Relational design" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} aria-invalid={!!fields.title} />
      </Field>
      <Field label="Module" htmlFor="a-module" error={fields.moduleId}>
        <Select id="a-module" value={v.moduleId} onChange={(e) => setV({ ...v, moduleId: e.target.value })}>
          {modules.map((m) => (
            <option key={m.id} value={m.id}>{m.code} — {m.title} ({m.programme.code})</option>
          ))}
        </Select>
      </Field>
      <Field label="Submission deadline (Dhaka time)" htmlFor="a-deadline" error={fields.deadline}>
        <Input id="a-deadline" type="datetime-local" value={v.deadline} onChange={(e) => setV({ ...v, deadline: e.target.value })} aria-invalid={!!fields.deadline} />
      </Field>
      <Field label="Brief (optional)" htmlFor="a-desc">
        <Textarea id="a-desc" rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </Field>
      <FormAlert error={error} success={success} />
      <Button type="submit" disabled={busy || modules.length === 0}>{busy ? "Creating…" : "Create assessment"}</Button>
    </form>
  );
}

export function CloseAssessmentButton({ id, closed }: { id: string; closed: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={async () => {
          if (!closed && !confirm("Close this assessment? Students will no longer be able to submit, including late submissions.")) return;
          setBusy(true);
          const r = await callApi(`/api/assessments/${id}`, { method: "PATCH", json: { closed: !closed } });
          setBusy(false);
          if (!r.ok) return setError(r.error.message);
          router.refresh();
        }}
      >
        {closed ? <><Unlock /> Reopen submissions</> : <><Lock /> Close submissions</>}
      </Button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}
