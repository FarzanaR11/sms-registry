import { Prisma, type EnrolmentStatus } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "../db";
import { ApiError, notFound } from "../api";
import { computeAccount, dhakaDateString, dhakaToday, formatStudentNumber } from "../domain/rules";
import type { createStudentSchema, updateStudentSchema } from "../validation";
import { serializeAccount } from "./fees";

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;

/**
 * Atomically reserve the next sequence number for a year. A single
 * INSERT … ON CONFLICT DO UPDATE … RETURNING takes a row lock, so concurrent callers are serialised.
 */
export async function nextStudentNumber(tx: Prisma.TransactionClient, year: number): Promise<string> {
  const rows = await tx.$queryRaw<{ lastSeq: number }[]>`
    INSERT INTO "StudentIdCounter" ("year", "lastSeq") VALUES (${year}, 1)
    ON CONFLICT ("year") DO UPDATE SET "lastSeq" = "StudentIdCounter"."lastSeq" + 1
    RETURNING "lastSeq"`;
  return formatStudentNumber(year, rows[0].lastSeq);
}

function defaultFeeDueDate(): Date {
  // 30 days from today (Dhaka) — a typical first-instalment window.
  return new Date(dhakaToday().getTime() + 30 * 86_400_000);
}

export async function createStudent(input: CreateStudentInput) {
  const programme = await prisma.programme.findUnique({ where: { id: input.programmeId } });
  if (!programme) throw new ApiError(400, "VALIDATION_ERROR", "Programme not found.", { programmeId: ["Choose a programme"] });
  if (input.yearOfStudy > programme.durationYears) {
    throw new ApiError(400, "VALIDATION_ERROR", "Year of study exceeds programme length.", {
      yearOfStudy: [`${programme.name} is a ${programme.durationYears}-year programme`],
    });
  }

  const enrolmentYear = Number(dhakaDateString(new Date()).slice(0, 4));

  return prisma.$transaction(async (tx) => {
    const studentNumber = await nextStudentNumber(tx, enrolmentYear);
    const student = await tx.student.create({
      data: {
        studentNumber,
        fullName: input.fullName,
        email: input.email,
        dateOfBirth: input.dateOfBirth,
        programmeId: input.programmeId,
        academicYear: input.academicYear,
        yearOfStudy: input.yearOfStudy,
        status: input.status,
        // Results are withheld until staff explicitly publish them.
        resultRelease: { create: { published: false } },
      },
    });
    if (input.assignFee) {
      await tx.feeCharge.create({
        data: {
          studentId: student.id,
          academicYear: input.academicYear,
          description: `Tuition — ${programme.code} ${input.academicYear}`,
          amount: programme.annualFee,
          dueDate: input.feeDueDate ?? defaultFeeDueDate(),
        },
      });
    }
    return student;
  });
}

export async function updateStudent(id: string, input: UpdateStudentInput) {
  const existing = await prisma.student.findUnique({ where: { id }, include: { programme: true } });
  if (!existing) notFound("Student");

  const programme =
    input.programmeId && input.programmeId !== existing.programmeId
      ? await prisma.programme.findUnique({ where: { id: input.programmeId } })
      : existing.programme;
  if (!programme) throw new ApiError(400, "VALIDATION_ERROR", "Programme not found.", { programmeId: ["Choose a programme"] });

  const yearOfStudy = input.yearOfStudy ?? existing.yearOfStudy;
  if (yearOfStudy > programme.durationYears) {
    throw new ApiError(400, "VALIDATION_ERROR", "Year of study exceeds programme length.", {
      yearOfStudy: [`${programme.name} is a ${programme.durationYears}-year programme`],
    });
  }

  const statusChanged = input.status && input.status !== existing.status;
  return prisma.student.update({
    where: { id },
    data: { ...input, ...(statusChanged ? { statusChangedAt: new Date() } : {}) },
  });
}

export async function listStudents(filter: { q?: string; programmeId?: string; status?: EnrolmentStatus }) {
  const q = filter.q?.trim();
  const where: Prisma.StudentWhereInput = {
    ...(filter.programmeId ? { programmeId: filter.programmeId } : {}),
    ...(filter.status ? { status: filter.status } : {}),
    ...(q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { studentNumber: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const students = await prisma.student.findMany({
    where,
    orderBy: [{ studentNumber: "asc" }],
    include: {
      programme: { select: { id: true, code: true, name: true } },
      feeCharges: { select: { amount: true, dueDate: true } },
      payments: { select: { amount: true } },
    },
    take: 500,
  });
  const today = dhakaToday();
  return students.map(({ feeCharges, payments, ...s }) => ({
    ...s,
    account: serializeAccount(computeAccount(feeCharges, payments, today)),
  }));
}

export async function getStudentDetail(id: string) {
  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      programme: true,
      feeCharges: { orderBy: { dueDate: "asc" } },
      payments: { orderBy: [{ paidOn: "desc" }, { recordedAt: "desc" }] },
      submissions: { include: { assessment: { include: { module: true } } }, orderBy: { submittedAt: "desc" } },
      grades: { include: { assessment: { include: { module: true } } }, orderBy: { updatedAt: "desc" } },
      resultRelease: true,
    },
  });
  if (!student) return null;
  return { ...student, account: serializeAccount(computeAccount(student.feeCharges, student.payments)) };
}

export async function listProgrammes() {
  return prisma.programme.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { students: true } } } });
}
