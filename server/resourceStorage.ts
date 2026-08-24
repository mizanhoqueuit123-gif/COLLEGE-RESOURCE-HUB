import { nanoid } from "nanoid";
import { getSupabaseAdmin } from "./supabase";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/zip",
  "text/plain",
]);

export type ResourceFileInput = { fileName: string; mimeType: string; size: number; base64: string };

export function validateResourceFile(file: ResourceFileInput) {
  if (!ALLOWED_MIME_TYPES.has(file.mimeType)) throw new Error("This document type is not allowed.");
  if (!Number.isInteger(file.size) || file.size <= 0 || file.size > MAX_UPLOAD_BYTES) throw new Error("Files must be between 1 byte and 25 MB.");
  if (!/^[\w.() -]{1,255}$/.test(file.fileName)) throw new Error("The file name contains unsupported characters.");
  const payload = file.base64.includes(",") ? file.base64.split(",").at(-1)! : file.base64;
  const buffer = Buffer.from(payload, "base64");
  if (!buffer.length || buffer.length > MAX_UPLOAD_BYTES || Math.abs(buffer.length - file.size) > 2) throw new Error("The uploaded file content does not match its declared size.");
  return buffer;
}

const bucketName = () => process.env.SUPABASE_STORAGE_BUCKET || "uit-resources";

async function ensurePrivateResourceBucket() {
  const storage = getSupabaseAdmin().storage;
  const { data, error } = await storage.listBuckets();
  if (error) throw new Error("Document storage is unavailable.");
  if (!data.some(bucket => bucket.name === bucketName())) {
    const { error: createError } = await storage.createBucket(bucketName(), { public: false, fileSizeLimit: String(MAX_UPLOAD_BYTES) });
    if (createError && !createError.message.toLowerCase().includes("already exists")) throw new Error("Unable to initialize private document storage.");
  }
}

export async function uploadPendingResourceFile(userId: number, file: ResourceFileInput) {
  const buffer = validateResourceFile(file);
  await ensurePrivateResourceBucket();
  const safeName = file.fileName.toLowerCase().replace(/[^a-z0-9.()-]+/g, "-");
  const key = `pending/${userId}/${nanoid(18)}-${safeName}`;
  const { error } = await getSupabaseAdmin().storage.from(bucketName()).upload(key, buffer, { contentType: file.mimeType, upsert: false });
  if (error) throw new Error("The document could not be stored securely.");
  return { key, safeName };
}

export async function createPrivateDownloadUrl(key: string) {
  const { data, error } = await getSupabaseAdmin().storage.from(bucketName()).createSignedUrl(key, 60);
  if (error || !data?.signedUrl) throw new Error("The document is not available for download.");
  return data.signedUrl;
}

export const resourceUploadPolicy = { maxBytes: MAX_UPLOAD_BYTES, acceptedTypes: Array.from(ALLOWED_MIME_TYPES) };
