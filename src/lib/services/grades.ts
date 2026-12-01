import { prisma } from "../db";
import { ApiError, notFound } from "../api";
import { averageMark, classify, computeAccount, dhakaToday } from "../domain/rules";

export async function upsertGrade(studentId: string, assessmentId: string, mark: number) {
  const [student, assessment] = await Promise.all([
    prisma.student.findUnique({ where: { id: studentId }, include: { resultRelease: true } }),
    prisma.assessment.findUnique({ where: { id: assessmentId }, include: { module: true } }),
  ]);
  if (!student) notFound("Student");
  if (!assessment) notFound("Assessment");
  if (assessment.module.programmeId !== student.programmeId) {
    throw new ApiError(400, "NOT_ELIGIBLE", "This student is not on the programme for this assessment.");
  }
  const grade = await prisma.grade.upsert({
    where: { studentId_assessmentId: { studentId, assessmentId } },
    create: { studentId, assessmentId, mark },
    update: { mark },
  });
  return {
    grade,
    classification: classify(mark),
    // Lets the UI warn: "this student's results are already visible — they'll see the new mark immediately".
    resultsPublished: student.resultRelease?.published ?? false,
  };
}

export async function deleteGrade(studentId: string, assessmentId: string) {
  const existing = await prisma.grade.findUnique({ where: { studentId_assessmentId: { studentId, assessmentId } } });
  if (!existing) notFound("Grade");
  await prisma.grade.delete({ where: { id: existing.id } });
}

export async function setResultRelease(studentId: string, published: boolean, withheldReason?: string | null) {
  const student = await prisma.student.findUnique({ where: { id: studentId }, include: { _count: { select: { grades: true } } } });
  if (!student) notFound("Student");
  if (published && student._count.grades === 0) {
    throw new ApiError(409, "NOTHING_TO_PUBLISH", "This student has no grades yet — there is nothing to publish.");
  }
  return prisma.resultRelease.upsert({
    where: { studentId },
    create: { studentId, published, publishedAt: published ? new Date() : null, withheldReason: published ? null : withheldReason || null },
    update: { published, publishedAt: published ? new Date() : null, withheldReason: published ? null : withheldReason || null },
  });
}

/** Full marksheet — staff only. */
export async function getMarksheet(studentId: string) {
  const grades = await prisma.grade.findMany({
    where: { studentId },
    include: { assessment: { include: { module: true } } },
    orderBy: [{ assessment: { module: { code: "asc" } } }, { assessment: { deadline: "asc" } }],
  });
  const rows = grades.map((g) => ({
    id: g.id,
    assessmentId: g.assessmentId,
    assessmentTitle: g.assessment.title,
    moduleCode: g.assessment.module.code,
    moduleTitle: g.assessment.module.title,
    mark: g.mark,
    classification: classify(g.mark),
    updatedAt: g.updatedAt,
  }));
  const avg = averageMark(rows.map((r) => r.mark));
  return { rows, average: avg, overall: avg === null ? null : classify(Math.round(avg)) };
}

/**
 * Student-facing results. The publish check happens HERE, on the server: a withheld student's
 * marks are never sent to the browser, so they can't be revealed by inspecting the page or API.
 */
export async function getStudentResults(studentId: string) {
  const release = await prisma.resultRelease.findUnique({ where: { studentId } });
  if (!release?.published) {
    return { published: false as const };
  }
  const sheet = await getMarksheet(studentId);
  return { published: true as const, publishedAt: release.publishedAt, ...sheet };
}

/** Publish/withhold overview for staff, with fee status alongside (results are often held for debt). */
export async function listResultReleases() {
  const students = await prisma.student.findMany({
    orderBy: { studentNumber: "asc" },
    include: {
      programme: { select: { code: true } },
      grades: { select: { mark: true } },
      resultRelease: true,
      feeCharges: { select: { amount: true, dueDate: true } },
      payments: { select: { amount: true } },
    },
  });
  const today = dhakaToday();
  return students.map((s) => {
    const marks = s.grades.map((g) => g.mark);
    const avg = averageMark(marks);
    const account = computeAccount(s.feeCharges, s.payments, today);
    return {
      id: s.id,
      studentNumber: s.studentNumber,
      fullName: s.fullName,
      status: s.status,
      programmeCode: s.programme.code,
      gradedCount: marks.length,
      failCount: marks.filter((m) => m < 40).length,
      average: avg,
      overall: avg === null ? null : classify(Math.round(avg)),
      published: s.resultRelease?.published ?? false,
      publishedAt: s.resultRelease?.publishedAt ?? null,
      withheldReason: s.resultRelease?.withheldReason ?? null,
      isOverdue: account.isOverdue,
      overdueAmount: account.overdueAmount.toFixed(2),
    };
  });
}
