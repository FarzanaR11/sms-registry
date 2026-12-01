/** Request schemas — the single source of truth for what the API accepts. */
import { z } from "zod";
import {
  ENROLMENT_STATUSES,
  MIN_ENROLMENT_AGE,
  ageOn,
  dhakaToday,
  isValidAcademicYear,
  parseDhakaLocalDateTime,
  parseMoney,
} from "./domain/rules";

const trimmed = (label: string, max = 120) =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`);

/** YYYY-MM-DD → UTC-midnight Date (matches Postgres DATE). */
const isoDate = (label: string) =>
  z
    .string({ required_error: `${label} is required` })
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} must be a valid date`)
    .transform((s, ctx) => {
      const d = new Date(`${s}T00:00:00.000Z`);
      if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${label} must be a valid date`, fatal: true });
        return z.NEVER;
      }
      return d;
    });

const academicYear = z
  .string({ required_error: "Academic year is required" })
  .trim()
  .refine(isValidAcademicYear, "Use the format 2026/27");

const money = (label: string) =>
  z.union([z.string(), z.number()]).transform((v, ctx) => {
    try {
      return parseMoney(v);
    } catch (e) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${label}: ${(e as Error).message}`, fatal: true });
      return z.NEVER;
    }
  });

const studentFields = {
  fullName: trimmed("Full name"),
  email: z
    .string({ required_error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Enter a valid email address")
    .max(254),
  dateOfBirth: isoDate("Date of birth").refine(
    (d) => ageOn(d, dhakaToday()) >= MIN_ENROLMENT_AGE,
    `Student must be at least ${MIN_ENROLMENT_AGE} years old`,
  ).refine((d) => ageOn(d, dhakaToday()) <= 100, "Check the date of birth"),
  programmeId: z.string({ required_error: "Programme is required" }).min(1, "Programme is required"),
  academicYear,
  yearOfStudy: z.coerce.number().int().min(1, "Year of study must be at least 1").max(10),
  status: z.enum(ENROLMENT_STATUSES, { errorMap: () => ({ message: "Choose a valid status" }) }),
};

export const createStudentSchema = z.object({
  ...studentFields,
  /** Assign this programme's tuition for the academic year at enrolment (default on). */
  assignFee: z.boolean().default(true),
  feeDueDate: isoDate("Fee due date").optional(),
});

export const updateStudentSchema = z.object(studentFields).partial().refine((v) => Object.keys(v).length > 0, {
  message: "Nothing to update",
});

export const studentQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  programmeId: z.string().optional(),
  status: z.enum(ENROLMENT_STATUSES).optional(),
});

export const assignFeeSchema = z.object({
  academicYear,
  /** Omit to use the programme's standard annual fee. */
  amount: money("Amount").optional(),
  dueDate: isoDate("Due date"),
  description: z.string().trim().max(120).optional(),
});

export const recordPaymentSchema = z.object({
  amount: money("Amount"),
  paidOn: isoDate("Payment date").refine((d) => d.getTime() <= dhakaToday().getTime(), "Payment date cannot be in the future"),
  reference: z
    .string({ required_error: "Reference is required" })
    .trim()
    .toUpperCase()
    .min(3, "Reference is too short")
    .max(64)
    .regex(/^[A-Z0-9\-_/]+$/, "Use letters, numbers, - _ / only"),
  method: z.enum(["BANK_TRANSFER", "MOBILE_BANKING", "CARD", "CASH"]).default("BANK_TRANSFER"),
  note: z.string().trim().max(500).optional(),
});

export const createAssessmentSchema = z.object({
  title: trimmed("Title", 160),
  moduleId: z.string({ required_error: "Module is required" }).min(1, "Module is required"),
  description: z.string().trim().max(2000).optional(),
  /** datetime-local value, interpreted as Dhaka time. */
  deadline: z
    .string({ required_error: "Deadline is required" })
    .transform((s, ctx) => {
      try {
        return parseDhakaLocalDateTime(s);
      } catch {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid deadline", fatal: true });
        return z.NEVER;
      }
    })
    .refine((d) => d.getTime() > Date.now(), "Deadline must be in the future"),
});

export const updateAssessmentSchema = z.object({
  closed: z.boolean(),
});

export const gradeSchema = z.object({
  studentId: z.string().min(1),
  assessmentId: z.string().min(1),
  mark: z.coerce
    .number({ invalid_type_error: "Mark must be a number" })
    .int("Mark must be a whole number")
    .min(0, "Mark must be between 0 and 100")
    .max(100, "Mark must be between 0 and 100"),
});

export const releaseSchema = z.object({
  published: z.boolean(),
  withheldReason: z.string().trim().max(200).optional().nullable(),
});

export const sessionSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("staff") }),
  z.object({ role: z.literal("student"), studentId: z.string().min(1) }),
]);
