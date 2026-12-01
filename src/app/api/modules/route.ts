import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { requireStaff } from "@/lib/session";
import { listModules } from "@/lib/services/assessments";

export const GET = route(async () => {
  await requireStaff();
  return NextResponse.json({ data: await listModules() });
});
