import { NextResponse } from "next/server";
import { ApiError, route } from "@/lib/api";
import { requireStudent } from "@/lib/session";
import { submitAssessment } from "@/lib/services/assessments";

/** multipart/form-data with a single "file" field. The student is taken from the session, never the body. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const session = await requireStudent();
  const { id } = await params;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "BAD_REQUEST", "Expected a file upload.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "NO_FILE", "Choose a file to upload.");
  const submission = await submitAssessment(session.studentId, id, file);
  return NextResponse.json(
    { data: { id: submission.id, isLate: submission.isLate, attempt: submission.attempt, submittedAt: submission.submittedAt } },
    { status: submission.attempt > 1 ? 200 : 201 },
  );
});
