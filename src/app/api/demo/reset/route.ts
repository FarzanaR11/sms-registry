import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ApiError, route } from "@/lib/api";
import { getSession } from "@/lib/session";
import { isDemoMode } from "@/lib/demo/mode";
import { seedDemo } from "@/lib/demo/seed";

export const maxDuration = 60;

/**
 * POST /api/demo/reset: wipe and reload the demo dataset.
 * Only exists when DEMO_MODE=true. Allowed for staff, or for anyone while the database is empty
 * (first-run bootstrap on a fresh deployment, so no terminal access is needed).
 */
export const POST = route(async () => {
  if (!isDemoMode()) throw new ApiError(404, "NOT_FOUND", "Not found.");
  const session = await getSession();
  if (session.role !== "staff") {
    const existing = await prisma.student.count();
    if (existing > 0) throw new ApiError(403, "FORBIDDEN", "Staff access required.");
  }
  const counts = await seedDemo(prisma);
  return NextResponse.json({ data: counts });
});
