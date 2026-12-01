import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { listAccounts } from "./fees";

/** Everything a Registry Administrator needs to see first thing in the morning. */
export async function getDashboard() {
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 86_400_000);

  const [statusCounts, accounts, upcoming, recentLate, withheldWithGrades, ungradedSubs] = await Promise.all([
    prisma.student.groupBy({ by: ["status"], _count: { _all: true } }),
    listAccounts(),
    prisma.assessment.findMany({
      where: { deadline: { gte: now, lte: weekAhead }, closedAt: null },
      orderBy: { deadline: "asc" },
      include: { module: true, _count: { select: { submissions: true } } },
    }),
    prisma.submission.findMany({
      where: { isLate: true },
      orderBy: { submittedAt: "desc" },
      take: 5,
      include: { student: true, assessment: { include: { module: true } } },
    }),
    prisma.student.count({ where: { grades: { some: {} }, OR: [{ resultRelease: null }, { resultRelease: { published: false } }] } }),
    // Submissions that exist but have no grade yet = marking backlog.
    prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count FROM "Submission" s
      LEFT JOIN "Grade" g ON g."studentId" = s."studentId" AND g."assessmentId" = s."assessmentId"
      WHERE g.id IS NULL`,
  ]);

  const byStatus = Object.fromEntries(statusCounts.map((s) => [s.status, s._count._all])) as Record<string, number>;
  const overdue = accounts.filter((a) => a.account.isOverdue);
  const sum = (vals: string[]) => vals.reduce((s, v) => s.plus(v), new Prisma.Decimal(0)).toFixed(2);

  return {
    byStatus,
    totalStudents: statusCounts.reduce((n, s) => n + s._count._all, 0),
    outstandingTotal: sum(accounts.filter((a) => Number(a.account.balance) > 0).map((a) => a.account.balance)),
    overdueTotal: sum(overdue.map((a) => a.account.overdueAmount)),
    overdue,
    upcoming,
    recentLate,
    withheldWithGrades,
    markingBacklog: Number(ungradedSubs[0]?.count ?? 0),
  };
}
