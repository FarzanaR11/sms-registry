import { NextResponse } from "next/server";
import { readJson, route } from "@/lib/api";
import { requireStaff } from "@/lib/session";
import { assignFee } from "@/lib/services/fees";
import { assignFeeSchema } from "@/lib/validation";

export const POST = route<{ id: string }>(async (req, { params }) => {
  await requireStaff();
  const { id } = await params;
  const charge = await assignFee(id, assignFeeSchema.parse(await readJson(req)));
  return NextResponse.json({ data: { ...charge, amount: charge.amount.toFixed(2) } }, { status: 201 });
});
