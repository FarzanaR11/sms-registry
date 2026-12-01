import { NextResponse } from "next/server";
import { readJson, route } from "@/lib/api";
import { getSession, requireStaff } from "@/lib/session";
import { createAssessment, listAssessmentsForStaff, listAssessmentsForStudent } from "@/lib/services/assessments";
import { createAssessmentSchema } from "@/lib/validation";
import { ApiError } from "@/lib/api";

/** Staff see everything; a student sees only their programme's assessments and their own submissions. */
export const GET = route(async () => {
  const s = await getSession();
  if (s.role === "staff") return NextResponse.json({ data: await listAssessmentsForStaff() });
  if (s.role === "student") return NextResponse.json({ data: await listAssessmentsForStudent(s.studentId) });
  throw new ApiError(401, "UNAUTHENTICATED", "Choose a role first.");
});

export const POST = route(async (req) => {
  await requireStaff();
  const assessment = await createAssessment(createAssessmentSchema.parse(await readJson(req)));
  return NextResponse.json({ data: assessment }, { status: 201 });
});
