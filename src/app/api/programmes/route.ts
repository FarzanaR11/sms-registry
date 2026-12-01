import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { requireStaff } from "@/lib/session";
import { listProgrammes } from "@/lib/services/students";

export const GET = route(async () => {
  await requireStaff();
  const programmes = await listProgrammes();
  return NextResponse.json({ data: programmes.map((p) => ({ ...p, annualFee: p.annualFee.toFixed(2) })) });
});
