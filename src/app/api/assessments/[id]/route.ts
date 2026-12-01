import { NextResponse } from "next/server";
import { notFound, readJson, route } from "@/lib/api";
import { requireStaff } from "@/lib/session";
import { getAssessmentRoster, setAssessmentClosed } from "@/lib/services/assessments";
import { updateAssessmentSchema } from "@/lib/validation";

type P = { id: string };

export const GET = route<P>(async (_req, { params }) => {
  await requireStaff();
  const { id } = await params;
  const roster = await getAssessmentRoster(id);
  if (!roster) notFound("Assessment");
  return NextResponse.json({ data: roster });
});

/** PATCH { closed: true } stops all further submissions (e.g. once marking starts). */
export const PATCH = route<P>(async (req, { params }) => {
  await requireStaff();
  const { id } = await params;
  const { closed } = updateAssessmentSchema.parse(await readJson(req));
  return NextResponse.json({ data: await setAssessmentClosed(id, closed) });
});
