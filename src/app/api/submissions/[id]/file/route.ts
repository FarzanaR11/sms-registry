import { prisma } from "@/lib/db";
import { notFound, route } from "@/lib/api";
import { requireStaffOrSelf } from "@/lib/session";
import { readStoredFile } from "@/lib/storage";

/** Download a submitted file — staff, or the student who submitted it. */
export const GET = route<{ id: string }>(async (_req, { params }) => {
  const { id } = await params;
  const sub = await prisma.submission.findUnique({ where: { id } });
  if (!sub) notFound("Submission");
  await requireStaffOrSelf(sub.studentId);
  let data: Buffer;
  try {
    data = await readStoredFile(sub.storedPath);
  } catch {
    notFound("File");
  }
  const safeName = sub.originalName.replace(/[^\w.\- ]+/g, "_");
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": sub.mimeType,
      "Content-Length": String(data.length),
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
});
