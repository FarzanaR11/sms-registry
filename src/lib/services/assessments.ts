import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { prisma } from "../db";
import { ApiError, notFound } from "../api";
import {
  ALLOWED_UPLOADS,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_MB,
  canSubmitCoursework,
  decideSubmission,
  detectUploadKind,
} from "../domain/rules";
import { deleteFile, saveFile } from "../storage";
import type { createAssessmentSchema } from "../validation";

export async function listModules() {
  return prisma.module.findMany({ orderBy: { code: "asc" }, include: { programme: { select: { code: true, name: true } } } });
}

export async function createAssessment(input: z.infer<typeof createAssessmentSchema>) {
  const mod = await prisma.module.findUnique({ where: { id: input.moduleId } });
  if (!mod) throw new ApiError(400, "VALIDATION_ERROR", "Module not found.", { moduleId: ["Choose a module"] });
  return prisma.assessment.create({ data: input });
}

export async function setAssessmentClosed(id: string, closed: boolean) {
  const a = await prisma.assessment.findUnique({ where: { id } });
  if (!a) notFound("Assessment");
  return prisma.assessment.update({ where: { id }, data: { closedAt: closed ? new Date() : null } });
}

/** Staff overview: every assessment with submission / late / graded counts against the eligible cohort. */
export async function listAssessmentsForStaff() {
  const assessments = await prisma.assessment.findMany({
    orderBy: { deadline: "desc" },
    include: {
      module: { include: { programme: { select: { id: true, code: true, name: true } } } },
      submissions: { select: { isLate: true } },
      _count: { select: { grades: true } },
    },
  });
  const cohortSizes = await prisma.student.groupBy({
    by: ["programmeId"],
    where: { status: "ENROLLED" },
    _count: { _all: true },
  });
  const cohort = new Map(cohortSizes.map((c) => [c.programmeId, c._count._all]));
  return assessments.map(({ submissions, _count, ...a }) => ({
    ...a,
    cohortSize: cohort.get(a.module.programmeId) ?? 0,
    submittedCount: submissions.length,
    lateCount: submissions.filter((s) => s.isLate).length,
    gradedCount: _count.grades,
  }));
}

/**
 * The marking roster for one assessment: every enrolled student on the programme, PLUS anyone
 * (e.g. later withdrawn) who already has a submission or grade — so no work silently disappears.
 */
export async function getAssessmentRoster(id: string) {
  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: { module: { include: { programme: true } } },
  });
  if (!assessment) return null;

  const students = await prisma.student.findMany({
    where: {
      programmeId: assessment.module.programmeId,
      OR: [
        { status: "ENROLLED" },
        { submissions: { some: { assessmentId: id } } },
        { grades: { some: { assessmentId: id } } },
      ],
    },
    orderBy: { studentNumber: "asc" },
    include: {
      submissions: { where: { assessmentId: id } },
      grades: { where: { assessmentId: id } },
      resultRelease: true,
    },
  });

  return {
    assessment,
    rows: students.map((s) => ({
      student: { id: s.id, studentNumber: s.studentNumber, fullName: s.fullName, status: s.status },
      submission: s.submissions[0] ?? null,
      grade: s.grades[0] ?? null,
      published: s.resultRelease?.published ?? false,
    })),
  };
}

/** Student view: assessments for their programme's modules with their own submission state. */
export async function listAssessmentsForStudent(studentId: string) {
  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) notFound("Student");
  const assessments = await prisma.assessment.findMany({
    where: { module: { programmeId: student.programmeId } },
    orderBy: { deadline: "asc" },
    include: { module: true, submissions: { where: { studentId } } },
  });
  return {
    student,
    canSubmit: canSubmitCoursework(student.status),
    assessments: assessments.map(({ submissions, ...a }) => ({ ...a, submission: submissions[0] ?? null })),
  };
}

export async function submitAssessment(studentId: string, assessmentId: string, file: File) {
  // 1. Validate the file itself before touching the database or disk.
  if (file.size === 0) throw new ApiError(400, "EMPTY_FILE", "The selected file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new ApiError(413, "FILE_TOO_LARGE", `Files must be ${MAX_UPLOAD_MB} MB or smaller.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectUploadKind(bytes, file.name);
  if (!kind) {
    throw new ApiError(415, "UNSUPPORTED_FILE", "Only PDF or Word (.docx) files are accepted, and the file must be a genuine document.");
  }

  // 2. Eligibility.
  const [student, assessment] = await Promise.all([
    prisma.student.findUnique({ where: { id: studentId } }),
    prisma.assessment.findUnique({ where: { id: assessmentId }, include: { module: true } }),
  ]);
  if (!student) notFound("Student");
  if (!assessment) notFound("Assessment");
  if (assessment.module.programmeId !== student.programmeId) {
    throw new ApiError(403, "NOT_ELIGIBLE", "This assessment is not part of your programme.");
  }

  const existing = await prisma.submission.findUnique({ where: { studentId_assessmentId: { studentId, assessmentId } } });
  const precheck = decideSubmission({
    now: new Date(),
    deadline: assessment.deadline,
    closedAt: assessment.closedAt,
    hasExistingSubmission: !!existing,
    studentStatus: student.status,
  });
  if (!precheck.allowed) throw new ApiError(409, precheck.code, precheck.reason);

  // 3. Persist the file under a fresh, unguessable name (never the user-supplied name).
  const storedPath = await saveFile(
    `${assessmentId}/${studentId}-${randomUUID()}${ALLOWED_UPLOADS[kind].ext}`,
    bytes,
    ALLOWED_UPLOADS[kind].mime,
  );

  // 4. Re-decide inside the transaction with the authoritative server time and row state.
  try {
    const { submission, replacedPath } = await prisma.$transaction(async (tx) => {
      const current = await tx.submission.findUnique({ where: { studentId_assessmentId: { studentId, assessmentId } } });
      const now = new Date();
      const decision = decideSubmission({
        now,
        deadline: assessment.deadline,
        closedAt: assessment.closedAt,
        hasExistingSubmission: !!current,
        studentStatus: student.status,
      });
      if (!decision.allowed) throw new ApiError(409, decision.code, decision.reason);

      const data = {
        originalName: file.name.slice(0, 255),
        storedPath,
        mimeType: ALLOWED_UPLOADS[kind].mime,
        sizeBytes: file.size,
        submittedAt: now,
        isLate: decision.isLate,
      };
      const submission = current
        ? await tx.submission.update({ where: { id: current.id }, data: { ...data, attempt: current.attempt + 1 } })
        : await tx.submission.create({ data: { ...data, studentId, assessmentId } });
      return { submission, replacedPath: current?.storedPath ?? null };
    });
    if (replacedPath) await deleteFile(replacedPath);
    return submission;
  } catch (err) {
    await deleteFile(storedPath);
    if ((err as { code?: string }).code === "P2002") {
      throw new ApiError(409, "CONCURRENT_SUBMISSION", "Another upload for this assessment just completed. Refresh and try again.");
    }
    throw err;
  }
}
