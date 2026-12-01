import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { requireStaffOrSelf } from "@/lib/session";
import { getMarksheet, getStudentResults } from "@/lib/services/grades";

/**
 * Staff: full marksheet regardless of publication.
 * Student (self): marks only if published; otherwise { published: false } and no marks at all.
 */
export const GET = route<{ id: string }>(async (_req, { params }) => {
  const { id } = await params;
  const session = await requireStaffOrSelf(id);
  if (session.role === "staff") return NextResponse.json({ data: await getMarksheet(id) });
  return NextResponse.json({ data: await getStudentResults(id) });
});
