"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { Button } from "../ui/button";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/domain/rules";
import { callApi } from "./api-client";
import { FormAlert } from "./form-alert";

export function UploadForm({ assessmentId, isResubmission, pastDeadline }: { assessmentId: string; isResubmission: boolean; pastDeadline: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function pick(f: File | null) {
    setError(null);
    setSuccess(null);
    if (f && !/\.(pdf|docx)$/i.test(f.name)) return setError("Only PDF or Word (.docx) files are accepted."), setFile(null);
    if (f && f.size > MAX_UPLOAD_BYTES) return setError(`Files must be ${MAX_UPLOAD_MB} MB or smaller.`), setFile(null);
    setFile(f);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError("Choose a file first.");
    if (pastDeadline && !confirm("The deadline has passed. Your submission will be accepted but marked LATE, and you won't be able to replace it. Submit now?")) return;
    setBusy(true);
    const form = new FormData();
    form.append("file", file);
    const r = await callApi<{ isLate: boolean; attempt: number }>(`/api/assessments/${assessmentId}/submissions`, { body: form, method: "POST" });
    setBusy(false);
    if (!r.ok) return setError(r.error.message);
    setSuccess(r.data.isLate ? "Submitted — marked late." : r.data.attempt > 1 ? `Resubmitted (attempt ${r.data.attempt}). Your previous file has been replaced.` : "Submitted on time.");
    setFile(null);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={input}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
          className="block text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-muted file:px-3 file:py-1.5 file:text-sm file:font-medium"
          aria-label="Choose PDF or DOCX file"
        />
        <Button type="submit" size="sm" disabled={busy || !file} variant={pastDeadline ? "destructive" : "default"}>
          <Upload /> {busy ? "Uploading…" : pastDeadline ? "Submit late" : isResubmission ? "Resubmit" : "Submit"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">PDF or DOCX, max {MAX_UPLOAD_MB} MB.{isResubmission && !pastDeadline ? " Resubmitting replaces your current file." : ""}</p>
      <FormAlert error={error} success={success} />
    </form>
  );
}
