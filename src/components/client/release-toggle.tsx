"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { callApi } from "./api-client";

export function ReleaseToggle({
  studentId,
  published,
  withheldReason,
  gradedCount,
  isOverdue,
}: {
  studentId: string;
  published: boolean;
  withheldReason: string | null;
  gradedCount: number;
  isOverdue: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState(withheldReason ?? "");
  const [error, setError] = useState<string | null>(null);

  async function send(publish: boolean) {
    if (publish && isOverdue && !confirm("This student has an overdue fee balance. Publish results anyway?")) return;
    setBusy(true);
    setError(null);
    const r = await callApi(`/api/students/${studentId}/release`, {
      method: "PUT",
      json: { published: publish, withheldReason: publish ? null : reason || null },
    });
    setBusy(false);
    if (!r.ok) return setError(r.error.message);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-1">
      {published ? (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => send(false)}>
          <EyeOff /> Withhold
        </Button>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            aria-label="Reason withheld (internal)"
            placeholder="Reason (internal, optional)"
            className="h-8 w-48 text-xs"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => reason !== (withheldReason ?? "") && send(false)}
          />
          <Button size="sm" disabled={busy || gradedCount === 0} onClick={() => send(true)} title={gradedCount === 0 ? "No grades to publish" : undefined}>
            <Eye /> Publish
          </Button>
        </div>
      )}
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}
