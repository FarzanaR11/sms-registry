import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ApiError, readJson, route } from "@/lib/api";
import { ROLE_COOKIE, STUDENT_COOKIE } from "@/lib/session";
import { sessionSchema } from "@/lib/validation";

const cookieOpts = { httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 8 };

/** Role toggle: POST { role: "staff" } or { role: "student", studentId }. */
export const POST = route(async (req) => {
  const body = sessionSchema.parse(await readJson(req));
  const res = NextResponse.json({ ok: true, role: body.role });
  if (body.role === "student") {
    const s = await prisma.student.findUnique({ where: { id: body.studentId }, select: { id: true } });
    if (!s) throw new ApiError(404, "NOT_FOUND", "Student not found.");
    res.cookies.set(STUDENT_COOKIE, s.id, cookieOpts);
  } else {
    res.cookies.delete(STUDENT_COOKIE);
  }
  res.cookies.set(ROLE_COOKIE, body.role, cookieOpts);
  return res;
});

export const DELETE = route(async () => {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ROLE_COOKIE);
  res.cookies.delete(STUDENT_COOKIE);
  return res;
});
