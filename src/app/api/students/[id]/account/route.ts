import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { requireStaffOrSelf } from "@/lib/session";
import { getAccount } from "@/lib/services/fees";

/** Real-time balance — always derived from the ledger at request time. */
export const GET = route<{ id: string }>(async (_req, { params }) => {
  const { id } = await params;
  await requireStaffOrSelf(id);
  return NextResponse.json({ data: await getAccount(id) });
});
