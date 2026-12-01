import { AlertTriangle, CheckCircle2, Clock, EyeOff, Eye } from "lucide-react";
import { Badge } from "./ui/badge";
import { STATUS_LABEL, classify, formatBDT, type Classification, type EnrolmentStatusValue } from "@/lib/domain/rules";
import { cn } from "@/lib/utils";

const statusTone = { ENROLLED: "green", DEFERRED: "amber", WITHDRAWN: "gray", COMPLETED: "blue" } as const;

export function StatusBadge({ status }: { status: EnrolmentStatusValue }) {
  return <Badge tone={statusTone[status]}>{STATUS_LABEL[status]}</Badge>;
}

const classTone: Record<Classification, "purple" | "blue" | "green" | "red"> = {
  Distinction: "purple",
  Merit: "blue",
  Pass: "green",
  Fail: "red",
};

export function ClassificationBadge({ mark, classification }: { mark?: number; classification?: Classification | null }) {
  const c = classification ?? (mark !== undefined ? classify(mark) : null);
  if (!c) return <span className="text-muted-foreground">—</span>;
  return <Badge tone={classTone[c]}>{c}</Badge>;
}

export function LateBadge() {
  return (
    <Badge tone="red">
      <Clock className="size-3" /> Late
    </Badge>
  );
}

export function OnTimeBadge() {
  return (
    <Badge tone="green">
      <CheckCircle2 className="size-3" /> On time
    </Badge>
  );
}

export function OverdueBadge({ days }: { days: number }) {
  return (
    <Badge tone="red">
      <AlertTriangle className="size-3" /> Overdue {days}d
    </Badge>
  );
}

export function PublishedBadge({ published }: { published: boolean }) {
  return published ? (
    <Badge tone="green"><Eye className="size-3" /> Published</Badge>
  ) : (
    <Badge tone="amber"><EyeOff className="size-3" /> Withheld</Badge>
  );
}

/** Balance with meaning: red if overdue, amber if outstanding but not yet due, green if settled/credit. */
export function Balance({ balance, isOverdue, className }: { balance: string; isOverdue: boolean; className?: string }) {
  const n = Number(balance);
  const tone = n < 0 ? "text-success" : n === 0 ? "text-muted-foreground" : isOverdue ? "text-danger font-semibold" : "text-amber-700";
  return (
    <span className={cn("tabular", tone, className)}>
      {n < 0 ? `${formatBDT(-n)} credit` : formatBDT(balance)}
    </span>
  );
}
