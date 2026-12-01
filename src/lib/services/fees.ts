import type { z } from "zod";
import { prisma } from "../db";
import { ApiError, notFound } from "../api";
import { computeAccount, dhakaToday, type AccountSummary } from "../domain/rules";
import type { assignFeeSchema, recordPaymentSchema } from "../validation";

/** JSON/RSC-safe account (Decimals → strings). */
export function serializeAccount(a: AccountSummary) {
  return {
    totalCharged: a.totalCharged.toFixed(2),
    totalPaid: a.totalPaid.toFixed(2),
    balance: a.balance.toFixed(2),
    overdueAmount: a.overdueAmount.toFixed(2),
    isOverdue: a.isOverdue,
    inCredit: a.inCredit,
    oldestOverdueDueDate: a.oldestOverdueDueDate?.toISOString().slice(0, 10) ?? null,
    daysOverdue: a.daysOverdue,
  };
}
export type AccountDTO = ReturnType<typeof serializeAccount>;

export async function getAccount(studentId: string) {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      feeCharges: { orderBy: { dueDate: "asc" } },
      payments: { orderBy: [{ paidOn: "desc" }, { recordedAt: "desc" }] },
    },
  });
  if (!student) notFound("Student");
  return {
    summary: serializeAccount(computeAccount(student.feeCharges, student.payments)),
    charges: student.feeCharges.map((c) => ({ ...c, amount: c.amount.toFixed(2) })),
    payments: student.payments.map((p) => ({ ...p, amount: p.amount.toFixed(2) })),
  };
}

export async function assignFee(studentId: string, input: z.infer<typeof assignFeeSchema>) {
  const student = await prisma.student.findUnique({ where: { id: studentId }, include: { programme: true } });
  if (!student) notFound("Student");
  return prisma.feeCharge.create({
    data: {
      studentId,
      academicYear: input.academicYear,
      // Snapshot the programme fee unless staff override it (e.g. scholarship / discount).
      amount: input.amount ?? student.programme.annualFee,
      dueDate: input.dueDate,
      description: input.description || `Tuition — ${student.programme.code} ${input.academicYear}`,
    },
  });
}

export async function recordPayment(studentId: string, input: z.infer<typeof recordPaymentSchema>) {
  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true, _count: { select: { feeCharges: true } } } });
  if (!student) notFound("Student");
  if (student._count.feeCharges === 0) {
    throw new ApiError(409, "NO_FEES_ASSIGNED", "Assign a fee to this student before recording payments.");
  }
  return prisma.payment.create({ data: { studentId, ...input } });
}

/** All students with a non-zero position, most overdue first — powers the dashboard and Fees page. */
export async function listAccounts(opts: { overdueOnly?: boolean } = {}) {
  const students = await prisma.student.findMany({
    where: { feeCharges: { some: {} } },
    select: {
      id: true,
      studentNumber: true,
      fullName: true,
      email: true,
      status: true,
      programme: { select: { code: true, name: true } },
      feeCharges: { select: { amount: true, dueDate: true } },
      payments: { select: { amount: true, paidOn: true }, orderBy: { paidOn: "desc" } },
    },
  });
  const today = dhakaToday();
  const rows = students.map(({ feeCharges, payments, ...s }) => ({
    ...s,
    lastPaymentOn: payments[0]?.paidOn ?? null,
    account: serializeAccount(computeAccount(feeCharges, payments, today)),
  }));
  const filtered = opts.overdueOnly ? rows.filter((r) => r.account.isOverdue) : rows;
  return filtered.sort(
    (a, b) =>
      b.account.daysOverdue - a.account.daysOverdue ||
      Number(b.account.balance) - Number(a.account.balance),
  );
}
