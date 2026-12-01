"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { Input } from "../ui/input";
import { ClassificationBadge } from "../badges";
import { isValidMark } from "@/lib/domain/rules";
import { callApi } from "./api-client";

/**
 * Inline mark entry. Saves on blur / Enter, validates 0–100 before sending,
 * and warns when changing a mark the student can already see.
 */
export function GradeCell({
  studentId,
  assessmentId,
  initialMark,
  published,
}: {
  studentId: string;
  assessmentId: string;
  initialMark: number | null;
  published: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initialMark?.toString() ?? "");
  const [saved, setSaved] = useState<number | null>(initialMark);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const trimmed = value.trim();
    if (trimmed === (saved?.toString() ?? "")) return;
    setError(null);

    if (trimmed === "") {
      if (saved === null) return;
      if (!confirm("Remove this mark?")) return setValue(saved.toString());
      setState("saving");
      const r = await callApi(`/api/grades`, { method: "DELETE", json: { studentId, assessmentId } });
      if (!r.ok) {
        setState("error");
        return setError(r.error.message);
      }
      setSaved(null);
      setState("saved");
      return router.refresh();
    }

    const n = Number(trimmed);
    if (!isValidMark(n)) {
      setState("error");
      return setError("Whole number 0–100");
    }
    if (published && saved !== null && !confirm(`Results for this student are already published. Change the mark from ${saved} to ${n}? They will see it immediately.`)) {
      return setValue(saved.toString());
    }
    setState("saving");
    const r = await callApi(`/api/grades`, { method: "PUT", json: { studentId, assessmentId, mark: n } });
    if (!r.ok) {
      setState("error");
      return setError(r.error.fields?.mark?.[0] ?? r.error.message);
    }
    setSaved(n);
    setState("saved");
    router.refresh();
  }

  const preview = isValidMark(Number(value)) && value.trim() !== "" ? Number(value) : saved;

  return (
    <div className="flex items-center gap-2">
      <Input
        aria-label="Mark out of 100"
        inputMode="numeric"
        className="h-8 w-20 text-right tabular"
        value={value}
        placeholder="—"
        onChange={(e) => { setValue(e.target.value); setState("idle"); }}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        aria-invalid={state === "error"}
      />
      <span className="w-24">{preview !== null && <ClassificationBadge mark={preview} />}</span>
      {state === "saving" && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
      {state === "saved" && <Check className="size-4 text-success" />}
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}
