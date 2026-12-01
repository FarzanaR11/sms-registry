import { NextResponse } from "next/server";
import { notFound, readJson, route } from "@/lib/api";
import { requireStaff, requireStaffOrSelf } from "@/lib/session";
import { getStudentDetail, updateStudent } from "@/lib/services/students";
import { updateStudentSchema } from "@/lib/validation";

type P = { id: string };

export const GET = route<P>(async (_req, { params }) => {
  const { id } = await params;
  await requireStaffOrSelf(id);
  const s = await getStudentDetail(id);
  if (!s) notFound("Student");
  // Students never receive grades through this endpoint — results go through /results (publish-gated).
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- grades are deliberately stripped
  const { grades, feeCharges, payments, programme, ...rest } = s;
  return NextResponse.json({
    data: {
      ...rest,
      programme: { ...programme, annualFee: programme.annualFee.toFixed(2) },
      feeCharges: feeCharges.map((c) => ({ ...c, amount: c.amount.toFixed(2) })),
      payments: payments.map((p) => ({ ...p, amount: p.amount.toFixed(2) })),
    },
  });
});

/** Student number is immutable and not accepted here. Students are never deleted — change status instead. */
export const PATCH = route<P>(async (req, { params }) => {
  await requireStaff();
  const { id } = await params;
  const input = updateStudentSchema.parse(await readJson(req));
  return NextResponse.json({ data: await updateStudent(id, input) });
});
