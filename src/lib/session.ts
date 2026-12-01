/**
 * Role separation (the brief allows "a simple role toggle" instead of auth).
 *
 * The role lives in an httpOnly cookie and is enforced on the SERVER in every page and API route
 * through requireStaff()/requireStudent(). Swapping in real authentication (e.g. NextAuth) means
 * replacing only getSession() — no page or route needs to change.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { ApiError } from "./api";

export const ROLE_COOKIE = "sms_role";
export const STUDENT_COOKIE = "sms_student";

export type Session =
  | { role: "staff" }
  | { role: "student"; studentId: string; studentNumber: string; fullName: string }
  | { role: "anonymous" };

export async function getSession(): Promise<Session> {
  const jar = await cookies();
  const role = jar.get(ROLE_COOKIE)?.value;
  if (role === "staff") return { role: "staff" };
  if (role === "student") {
    const id = jar.get(STUDENT_COOKIE)?.value;
    if (id) {
      const s = await prisma.student.findUnique({
        where: { id },
        select: { id: true, studentNumber: true, fullName: true },
      });
      if (s) return { role: "student", studentId: s.id, studentNumber: s.studentNumber, fullName: s.fullName };
    }
  }
  return { role: "anonymous" };
}

export async function requireStaff(): Promise<{ role: "staff" }> {
  const s = await getSession();
  if (s.role !== "staff") throw new ApiError(403, "FORBIDDEN", "Staff access required.");
  return s;
}

export async function requireStudent() {
  const s = await getSession();
  if (s.role !== "student") throw new ApiError(403, "FORBIDDEN", "Student access required.");
  return s;
}

/** Staff may access any student; a student may access only their own record. */
export async function requireStaffOrSelf(studentId: string) {
  const s = await getSession();
  if (s.role === "staff") return s;
  if (s.role === "student" && s.studentId === studentId) return s;
  throw new ApiError(403, "FORBIDDEN", "You do not have access to this record.");
}

/** For server-rendered student pages: redirect (never throw) when the role doesn't match. */
export async function studentPageSession() {
  const s = await getSession();
  if (s.role !== "student") redirect("/");
  return s;
}
