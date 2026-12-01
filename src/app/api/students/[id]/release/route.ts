import { NextResponse } from "next/server";
import { readJson, route } from "@/lib/api";
import { requireStaff } from "@/lib/session";
import { setResultRelease } from "@/lib/services/grades";
import { releaseSchema } from "@/lib/validation";

/** PUT { published: boolean, withheldReason?: string } */
export const PUT = route<{ id: string }>(async (req, { params }) => {
  await requireStaff();
  const { id } = await params;
  const { published, withheldReason } = releaseSchema.parse(await readJson(req));
  return NextResponse.json({ data: await setResultRelease(id, published, withheldReason) });
});
