import { NextResponse } from "next/server";
import { readJson, route } from "@/lib/api";
import { requireStaff } from "@/lib/session";
import { createStudent, listStudents } from "@/lib/services/students";
import { createStudentSchema, studentQuerySchema } from "@/lib/validation";

/** GET /api/students?q=&programmeId=&status= */
export const GET = route(async (req) => {
  await requireStaff();
  const params = Object.fromEntries(
    [...new URL(req.url).searchParams.entries()].filter(([, v]) => v !== ""),
  );
  const filter = studentQuerySchema.parse(params);
  return NextResponse.json({ data: await listStudents(filter) });
});

export const POST = route(async (req) => {
  await requireStaff();
  const input = createStudentSchema.parse(await readJson(req));
  const student = await createStudent(input);
  return NextResponse.json({ data: student }, { status: 201 });
});
