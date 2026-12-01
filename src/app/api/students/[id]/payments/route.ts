import { NextResponse } from "next/server";
import { readJson, route } from "@/lib/api";
import { requireStaff } from "@/lib/session";
import { getAccount, recordPayment } from "@/lib/services/fees";
import { recordPaymentSchema } from "@/lib/validation";

export const POST = route<{ id: string }>(async (req, { params }) => {
  await requireStaff();
  const { id } = await params;
  const payment = await recordPayment(id, recordPaymentSchema.parse(await readJson(req)));
  // Return the recomputed account so the UI shows the new balance immediately.
  const account = await getAccount(id);
  return NextResponse.json({ data: { payment: { ...payment, amount: payment.amount.toFixed(2) }, account: account.summary } }, { status: 201 });
});
