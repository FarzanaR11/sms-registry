import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, route } from "@/lib/api";
import { requireStaff } from "@/lib/session";
import { deleteGrade, upsertGrade } from "@/lib/services/grades";
import { gradeSchema } from "@/lib/validation";

/** PUT { studentId, assessmentId, mark } — create or update (one grade per student per assessment). */
export const PUT = route(async (req) => {
  await requireStaff();
  const { studentId, assessmentId, mark } = gradeSchema.parse(await readJson(req));
  return NextResponse.json({ data: await upsertGrade(studentId, assessmentId, mark) });
});

/** DELETE { studentId, assessmentId } — clear a mistakenly entered grade. */
export const DELETE = route(async (req) => {
  await requireStaff();
  const { studentId, assessmentId } = z.object({ studentId: z.string().min(1), assessmentId: z.string().min(1) }).parse(await readJson(req));
  await deleteGrade(studentId, assessmentId);
  return new NextResponse(null, { status: 204 });
});
