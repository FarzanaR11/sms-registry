"use client";
import { AlertCircle, CheckCircle2 } from "lucide-react";

export function FormAlert({ error, success }: { error?: string | null; success?: string | null }) {
  if (error)
    return (
      <div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
        <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
      </div>
    );
  if (success)
    return (
      <div role="status" className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> {success}
      </div>
    );
  return null;
}
