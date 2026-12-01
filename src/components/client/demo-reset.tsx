"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Database } from "lucide-react";
import { Button } from "../ui/button";
import { callApi } from "./api-client";

/** Lets reviewers restore the original demo dataset after experimenting. Shown only in DEMO_MODE. */
export function DemoResetButton({ variant = "reset" }: { variant?: "reset" | "load" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-1">
      <Button
        variant={variant === "load" ? "default" : "ghost"}
        size="sm"
        disabled={busy}
        onClick={async () => {
          if (variant === "reset" && !confirm("Reset ALL data to the original demo dataset? Changes made by anyone will be lost.")) return;
          setBusy(true);
          setError(null);
          const r = await callApi("/api/demo/reset", { method: "POST" });
          setBusy(false);
          if (!r.ok) return setError(r.error.message);
          router.refresh();
        }}
      >
        {variant === "load" ? <Database /> : <RotateCcw />}
        {busy ? "Loading demo data…" : variant === "load" ? "Load demo data" : "Reset demo data"}
      </Button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
