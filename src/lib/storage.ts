/**
 * File storage behind a tiny interface. Local disk for this build; replacing it with S3/R2
 * means re-implementing these three functions only.
 */
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(process.env.UPLOAD_DIR || "./uploads");

function resolveSafe(relPath: string): string {
  const full = path.resolve(ROOT, relPath);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Invalid storage path");
  return full;
}

export async function saveFile(relPath: string, data: Uint8Array): Promise<void> {
  const full = resolveSafe(relPath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data, { flag: "wx" }); // never overwrite an existing file
}

export async function readStoredFile(relPath: string): Promise<Buffer> {
  return readFile(resolveSafe(relPath));
}

export async function deleteFile(relPath: string): Promise<void> {
  try {
    await unlink(resolveSafe(relPath));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") console.error("[storage] delete failed", relPath, e);
  }
}
