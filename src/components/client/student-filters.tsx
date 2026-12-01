"use client";
import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input, Select } from "../ui/input";
import { Button } from "../ui/button";
import { ENROLMENT_STATUSES, STATUS_LABEL } from "@/lib/domain/rules";

/** Filters live in the URL, so a filtered list can be bookmarked or shared with a colleague. */
export function StudentFilters({ programmes }: { programmes: { id: string; code: string; name: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [pending, startTransition] = useTransition();

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    startTransition(() => router.replace(`${pathname}?${next.toString()}`));
  }

  // Debounced search-as-you-type.
  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    const t = setTimeout(() => update("q", q.trim()), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const hasFilters = params.get("q") || params.get("programmeId") || params.get("status");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-64 flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <Input
          aria-label="Search students"
          placeholder="Search name, Student ID or email…"
          className="pl-8"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <Select aria-label="Programme" className="w-auto" value={params.get("programmeId") ?? ""} onChange={(e) => update("programmeId", e.target.value)}>
        <option value="">All programmes</option>
        {programmes.map((p) => (
          <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
        ))}
      </Select>
      <Select aria-label="Status" className="w-auto" value={params.get("status") ?? ""} onChange={(e) => update("status", e.target.value)}>
        <option value="">All statuses</option>
        {ENROLMENT_STATUSES.map((s) => (
          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
        ))}
      </Select>
      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={() => { setQ(""); startTransition(() => router.replace(pathname)); }}>
          <X /> Clear
        </Button>
      )}
      {pending && <span className="text-xs text-muted-foreground">Updating…</span>}
    </div>
  );
}
