/**
 * Pure Registry business rules. No database, no framework — so every rule is unit-tested
 * (see rules.test.ts) and shared verbatim by API routes, pages and the seed script.
 */
import { Prisma } from "@prisma/client";

type Decimal = Prisma.Decimal;
const D = (v: Prisma.Decimal.Value) => new Prisma.Decimal(v);

/* ------------------------------------------------------------------ */
/* Time — the Registry operates on Bangladesh time (UTC+6, no DST).    */
/* ------------------------------------------------------------------ */

export const APP_TIMEZONE = "Asia/Dhaka";
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/** Calendar date (YYYY-MM-DD) in Dhaka for an instant. */
export function dhakaDateString(instant: Date): string {
  return new Date(instant.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

/** "Today" as a UTC-midnight Date, matching how Postgres DATE columns are returned by Prisma. */
export function dhakaToday(now: Date = new Date()): Date {
  return new Date(`${dhakaDateString(now)}T00:00:00.000Z`);
}

/** Interpret an <input type="datetime-local"> value ("2026-12-10T23:59") as Dhaka local time. */
export function parseDhakaLocalDateTime(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) {
    throw new Error("Invalid date-time");
  }
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  const d = new Date(`${withSeconds}+06:00`);
  if (Number.isNaN(d.getTime())) throw new Error("Invalid date-time");
  return d;
}

/** Current academic session label, Bangladesh/UK style (session starts in September). */
export function currentAcademicYear(now: Date = new Date()): string {
  const [y, m] = dhakaDateString(now).split("-").map(Number);
  const start = m >= 9 ? y : y - 1;
  return `${start}/${String((start + 1) % 100).padStart(2, "0")}`;
}

export const ACADEMIC_YEAR_PATTERN = /^(\d{4})\/(\d{2})$/;

export function isValidAcademicYear(value: string): boolean {
  const m = ACADEMIC_YEAR_PATTERN.exec(value);
  if (!m) return false;
  return (Number(m[1]) + 1) % 100 === Number(m[2]);
}

/* ------------------------------------------------------------------ */
/* Student ID                                                          */
/* ------------------------------------------------------------------ */

/** SMS-2026-0001. Sequence is padded to 4 digits but never truncated (10000 → SMS-2026-10000). */
export function formatStudentNumber(year: number, seq: number): string {
  if (!Number.isInteger(year) || !Number.isInteger(seq) || seq < 1) {
    throw new Error("Invalid student number components");
  }
  return `SMS-${year}-${String(seq).padStart(4, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Enrolment                                                           */
/* ------------------------------------------------------------------ */

export const ENROLMENT_STATUSES = ["ENROLLED", "DEFERRED", "WITHDRAWN", "COMPLETED"] as const;
export type EnrolmentStatusValue = (typeof ENROLMENT_STATUSES)[number];

export const STATUS_LABEL: Record<EnrolmentStatusValue, string> = {
  ENROLLED: "Enrolled",
  DEFERRED: "Deferred",
  WITHDRAWN: "Withdrawn",
  COMPLETED: "Completed",
};

/** Only actively enrolled students may submit coursework. */
export function canSubmitCoursework(status: EnrolmentStatusValue): boolean {
  return status === "ENROLLED";
}

/** Age in whole years on a given day. */
export function ageOn(dateOfBirth: Date, on: Date): number {
  let age = on.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    on.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (on.getUTCMonth() === dateOfBirth.getUTCMonth() && on.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}

export const MIN_ENROLMENT_AGE = 15;

/* ------------------------------------------------------------------ */
/* Fees & payments                                                     */
/* ------------------------------------------------------------------ */

export interface ChargeLike {
  amount: Prisma.Decimal.Value;
  dueDate: Date;
}
export interface PaymentLike {
  amount: Prisma.Decimal.Value;
}

export interface AccountSummary {
  totalCharged: Decimal;
  totalPaid: Decimal;
  /** Positive = student owes; negative = credit (overpaid). */
  balance: Decimal;
  /** Portion of the balance that is past its due date. Always ≥ 0. */
  overdueAmount: Decimal;
  isOverdue: boolean;
  /** Due date of the oldest charge not fully covered by payments, if it is past due. */
  oldestOverdueDueDate: Date | null;
  daysOverdue: number;
  inCredit: boolean;
}

/**
 * Derive a student's account position from their ledger.
 *
 * Payments are allocated FIFO against charges ordered by due date (oldest debt cleared first),
 * which is how a finance office would reconcile. Only charges whose due date has passed can
 * make the account overdue — a fee due next month is "outstanding" but not "overdue".
 */
export function computeAccount(
  charges: ChargeLike[],
  payments: PaymentLike[],
  today: Date = dhakaToday(),
): AccountSummary {
  const totalCharged = charges.reduce((s, c) => s.plus(D(c.amount)), D(0));
  const totalPaid = payments.reduce((s, p) => s.plus(D(p.amount)), D(0));
  const balance = totalCharged.minus(totalPaid);

  let remainingPayment = totalPaid;
  let overdueAmount = D(0);
  let oldestOverdueDueDate: Date | null = null;

  const ordered = [...charges].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  for (const charge of ordered) {
    const amount = D(charge.amount);
    const covered = Prisma.Decimal.min(amount, remainingPayment);
    remainingPayment = remainingPayment.minus(covered);
    const unpaid = amount.minus(covered);
    if (unpaid.greaterThan(0) && charge.dueDate.getTime() < today.getTime()) {
      overdueAmount = overdueAmount.plus(unpaid);
      if (!oldestOverdueDueDate) oldestOverdueDueDate = charge.dueDate;
    }
  }

  const daysOverdue = oldestOverdueDueDate
    ? Math.floor((today.getTime() - oldestOverdueDueDate.getTime()) / 86_400_000)
    : 0;

  return {
    totalCharged,
    totalPaid,
    balance,
    overdueAmount,
    isOverdue: overdueAmount.greaterThan(0),
    oldestOverdueDueDate,
    daysOverdue,
    inCredit: balance.lessThan(0),
  };
}

/** Parse a user-entered money amount: positive, max 2 decimal places, sane upper bound. */
export function parseMoney(input: string | number): Decimal {
  const s = String(input).trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) throw new Error("Enter an amount with at most 2 decimal places");
  const d = D(s);
  if (d.lessThanOrEqualTo(0)) throw new Error("Amount must be greater than zero");
  if (d.greaterThan("9999999999.99")) throw new Error("Amount is too large");
  return d;
}

/** ৳1,20,000.00 — Bangladeshi (lakh) digit grouping. */
export function formatBDT(value: Prisma.Decimal.Value): string {
  const d = D(value);
  const negative = d.isNegative();
  const [int, frac] = d.abs().toFixed(2).split(".");
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}` : last3;
  return `${negative ? "−" : ""}৳${grouped}.${frac}`;
}

/* ------------------------------------------------------------------ */
/* Assessment submission                                               */
/* ------------------------------------------------------------------ */

export type SubmissionDecision =
  | { allowed: true; isLate: boolean; isResubmission: boolean }
  | { allowed: false; reason: string; code: "ASSESSMENT_CLOSED" | "RESUBMISSION_AFTER_DEADLINE" | "NOT_ELIGIBLE" };

/**
 * Rules:
 *  - Before the deadline: submit, and resubmit as often as needed (latest replaces previous).
 *  - After the deadline, first submission: ACCEPTED but flagged late.
 *  - After the deadline, existing submission: REJECTED. Otherwise a student could submit on time,
 *    then silently replace the work after the deadline and keep the "on time" status.
 *  - Closed by staff (e.g. marking started): nothing accepted.
 *  - Only ENROLLED students may submit.
 */
export function decideSubmission(input: {
  now: Date;
  deadline: Date;
  closedAt: Date | null;
  hasExistingSubmission: boolean;
  studentStatus: EnrolmentStatusValue;
}): SubmissionDecision {
  if (!canSubmitCoursework(input.studentStatus)) {
    return {
      allowed: false,
      code: "NOT_ELIGIBLE",
      reason: `Students with status "${STATUS_LABEL[input.studentStatus]}" cannot submit coursework.`,
    };
  }
  if (input.closedAt && input.closedAt.getTime() <= input.now.getTime()) {
    return { allowed: false, code: "ASSESSMENT_CLOSED", reason: "This assessment is closed to submissions." };
  }
  const pastDeadline = input.now.getTime() > input.deadline.getTime();
  if (pastDeadline && input.hasExistingSubmission) {
    return {
      allowed: false,
      code: "RESUBMISSION_AFTER_DEADLINE",
      reason: "The deadline has passed. Your existing submission stands and can no longer be replaced.",
    };
  }
  return { allowed: true, isLate: pastDeadline, isResubmission: input.hasExistingSubmission };
}

/**
 * 4 MB: the hosting platform (Vercel serverless) rejects request bodies over 4.5 MB, and multipart
 * overhead must fit too. Ample for written coursework; larger media would use direct-to-storage uploads.
 */
export const MAX_UPLOAD_MB = 4;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export const ALLOWED_UPLOADS = {
  pdf: { mime: "application/pdf", ext: ".pdf" },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ext: ".docx",
  },
} as const;

/**
 * Identify a file by its leading bytes rather than trusting the name or browser-supplied MIME type.
 * PDF starts with "%PDF-"; DOCX is a ZIP container ("PK\x03\x04") that must contain word/document.xml.
 */
export function detectUploadKind(bytes: Uint8Array, fileName: string): "pdf" | "docx" | null {
  const lower = fileName.toLowerCase();
  const startsWith = (sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (lower.endsWith(".pdf") && startsWith([0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  if (lower.endsWith(".docx") && startsWith([0x50, 0x4b, 0x03, 0x04])) {
    // The ZIP central directory stores entry names in plain text; look for the Word main part.
    const marker = new TextEncoder().encode("word/document.xml");
    outer: for (let i = 0; i <= bytes.length - marker.length; i++) {
      for (let j = 0; j < marker.length; j++) if (bytes[i + j] !== marker[j]) continue outer;
      return "docx";
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Grades & classification                                             */
/* ------------------------------------------------------------------ */

export type Classification = "Distinction" | "Merit" | "Pass" | "Fail";

/** Pass ≥ 40, Merit ≥ 60, Distinction ≥ 70; below 40 is a Fail. */
export function classify(mark: number): Classification {
  if (!isValidMark(mark)) throw new Error("Mark must be a whole number from 0 to 100");
  if (mark >= 70) return "Distinction";
  if (mark >= 60) return "Merit";
  if (mark >= 40) return "Pass";
  return "Fail";
}

export function isValidMark(mark: number): boolean {
  return Number.isInteger(mark) && mark >= 0 && mark <= 100;
}

/** Mean of marks rounded to 1 dp, or null if none. */
export function averageMark(marks: number[]): number | null {
  if (marks.length === 0) return null;
  return Math.round((marks.reduce((a, b) => a + b, 0) / marks.length) * 10) / 10;
}
