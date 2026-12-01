/**
 * File storage behind a tiny interface with two drivers:
 *  - Vercel Blob when BLOB_READ_WRITE_TOKEN is set (hosted deployments: serverless disks are ephemeral)
 *  - Local disk otherwise (development), under UPLOAD_DIR
 *
 * `saveFile` returns the storage key that is persisted in Submission.storedPath:
 *  a blob URL for Vercel Blob, or a relative path for local disk. The other functions accept either,
 *  so existing rows keep working if the driver changes.
 *
 * Blob objects are written with an unguessable random suffix and their URLs are never sent to the
 * browser. Downloads are always streamed through the role-checked /api/submissions/:id/file route.
 */
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(process.env.UPLOAD_DIR || "./uploads");
const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const isUrl = (key: string) => /^https:\/\//.test(key);

function resolveSafe(relPath: string): string {
  const full = path.resolve(ROOT, relPath);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Invalid storage path");
  return full;
}

export async function saveFile(relPath: string, data: Uint8Array, contentType: string): Promise<string> {
  if (blobEnabled()) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`submissions/${relPath}`, Buffer.from(data), {
      access: "public",
      addRandomSuffix: true,
      contentType,
    });
    return blob.url;
  }
  const full = resolveSafe(relPath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data, { flag: "wx" }); // never overwrite an existing file
  return relPath;
}

export async function readStoredFile(key: string): Promise<Buffer> {
  if (isUrl(key)) {
    const res = await fetch(key, { cache: "no-store" });
    if (!res.ok) throw new Error(`Blob fetch failed (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }
  return readFile(resolveSafe(key));
}

export async function deleteFile(key: string): Promise<void> {
  try {
    if (isUrl(key)) {
      const { del } = await import("@vercel/blob");
      await del(key);
    } else {
      await unlink(resolveSafe(key));
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") console.error("[storage] delete failed", key, e);
  }
}
