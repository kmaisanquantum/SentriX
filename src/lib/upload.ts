import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { ValidationError } from "./errors";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_MIME = ["image/png", "image/jpeg", "image/webp"] as const;

const EXT_BY_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

// Detect the real type from magic bytes — never trust the client-supplied content type or name.
export function sniffImageMime(buf: Buffer): string | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return "image/png";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function uploadDir(): string {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");
}

export type StoredFile = { relPath: string; mime: string; size: number };

/**
 * Validates and stores an uploaded logo. Enforces size (2 MB), real image type via magic bytes,
 * and writes to a random filename under UPLOAD_DIR. Returns a relative path to store in the DB.
 */
export async function saveUpload(file: File, prefix = "logos"): Promise<StoredFile> {
  if (!file || typeof file.arrayBuffer !== "function") throw new ValidationError("No file was uploaded.");
  if (file.size === 0) throw new ValidationError("The uploaded file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new ValidationError("Images must be 2 MB or smaller.");

  const buf = Buffer.from(await file.arrayBuffer());
  const mime = sniffImageMime(buf);
  if (!mime || !(ALLOWED_MIME as readonly string[]).includes(mime)) {
    throw new ValidationError("Only PNG, JPEG or WebP images are allowed.");
  }

  const ext = EXT_BY_MIME[mime]!;
  const filename = `${crypto.randomUUID()}.${ext}`;
  const dir = path.join(uploadDir(), prefix);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, filename), buf);
  return { relPath: `${prefix}/${filename}`, mime, size: buf.length };
}

export async function deleteUpload(relPath: string | null | undefined): Promise<void> {
  if (!relPath) return;
  // Guard against path traversal: only allow a known prefix + basename.
  const safe = relPath.replace(/\.\./g, "").replace(/^\/+/, "");
  const abs = path.join(uploadDir(), safe);
  const root = path.resolve(uploadDir());
  if (!path.resolve(abs).startsWith(root)) return;
  try {
    await fs.unlink(abs);
  } catch {
    // already gone — nothing to do
  }
}

export function mimeFromPath(relPath: string): string {
  const ext = path.extname(relPath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "application/octet-stream";
}
