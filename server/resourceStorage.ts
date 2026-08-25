import { nanoid } from "nanoid";
import { getSupabaseAdmin } from "./supabase";

export const MAX_DIRECT_UPLOAD_BYTES = 5 * 1024 * 1024;
export const FILE_TOO_LARGE_MESSAGE = "File too large! Max allowed size is 5 MB.";
const ZIP_MIME_TYPES = new Set(["application/zip", "application/x-zip-compressed", "application/x-zip"]);
const EXTERNAL_RESOURCE_HOSTS = new Set(["drive.google.com", "docs.google.com", "onedrive.live.com", "1drv.ms"]);

export type ResourceFileInput = { fileName: string; mimeType: string; size: number; base64: string };
export type ResourceFileMetadata = Omit<ResourceFileInput, "base64">;
export type UploadedResourceFile = ResourceFileMetadata & { storageKey: string };

export function validateResourceFile(file: ResourceFileInput) {
  const fileName = file.fileName.trim();
  if (!/^[\w.() -]{1,255}$/.test(fileName)) throw new Error("The file name contains unsupported characters.");
  const extension = fileName.toLowerCase().match(/\.(pdf|zip)$/)?.[1];
  if (!extension) throw new Error("Direct uploads must be PDF or ZIP files.");
  if (!Number.isInteger(file.size) || file.size <= 0) throw new Error("The file size must be greater than zero.");
  if (file.size > MAX_DIRECT_UPLOAD_BYTES) throw new Error(FILE_TOO_LARGE_MESSAGE);

  const normalizedMimeType = file.mimeType.toLowerCase().trim();
  if (extension === "pdf" && normalizedMimeType !== "application/pdf") throw new Error("Direct uploads must be PDF or ZIP files.");
  if (extension === "zip" && !ZIP_MIME_TYPES.has(normalizedMimeType)) throw new Error("Direct uploads must be PDF or ZIP files.");

  const payload = file.base64.includes(",") ? file.base64.split(",").at(-1)! : file.base64;
  const buffer = Buffer.from(payload, "base64");
  if (!buffer.length) throw new Error("The uploaded file content is empty.");
  if (buffer.length > MAX_DIRECT_UPLOAD_BYTES) throw new Error(FILE_TOO_LARGE_MESSAGE);
  if (Math.abs(buffer.length - file.size) > 2) throw new Error("The uploaded file content does not match its declared size.");
  if (extension === "pdf" && !buffer.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error("The PDF file content could not be verified.");
  if (extension === "zip" && !(buffer[0] === 0x50 && buffer[1] === 0x4b && ([0x03, 0x05, 0x07].includes(buffer[2])) && ([0x04, 0x06, 0x08].includes(buffer[3])))) throw new Error("The ZIP file content could not be verified.");
  return buffer;
}

export function validateExternalResourceUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Enter a valid Google Drive or OneDrive HTTPS link.");
  }
  const hostname = url.hostname.toLowerCase();
  const isAllowedHost = EXTERNAL_RESOURCE_HOSTS.has(hostname) || hostname.endsWith(".sharepoint.com");
  if (url.protocol !== "https:" || !isAllowedHost) throw new Error("Enter a valid Google Drive or OneDrive HTTPS link.");
  return url.toString();
}

const bucketName = () => process.env.SUPABASE_STORAGE_BUCKET || "uit-resources";

async function ensurePrivateResourceBucket() {
  const storage = getSupabaseAdmin().storage;
  const { data, error } = await storage.listBuckets();
  if (error) throw new Error("Document storage is unavailable.");
  if (!data.some(bucket => bucket.name === bucketName())) {
    const { error: createError } = await storage.createBucket(bucketName(), { public: false, fileSizeLimit: String(MAX_DIRECT_UPLOAD_BYTES) });
    if (createError && !createError.message.toLowerCase().includes("already exists")) throw new Error("Unable to initialize private document storage.");
    return;
  }
  const { error: updateError } = await storage.updateBucket(bucketName(), { public: false, fileSizeLimit: String(MAX_DIRECT_UPLOAD_BYTES) });
  if (updateError) throw new Error("Unable to apply the private document storage limit.");
}

function validateResourceFileMetadata(file: ResourceFileMetadata) {
  const fileName = file.fileName.trim();
  if (!/^[\w.() -]{1,255}$/.test(fileName)) throw new Error("The file name contains unsupported characters.");
  const extension = fileName.toLowerCase().match(/\.(pdf|zip)$/)?.[1];
  if (!extension) throw new Error("Direct uploads must be PDF or ZIP files.");
  if (!Number.isInteger(file.size) || file.size <= 0) throw new Error("The file size must be greater than zero.");
  if (file.size > MAX_DIRECT_UPLOAD_BYTES) throw new Error(FILE_TOO_LARGE_MESSAGE);
  const normalizedMimeType = file.mimeType.toLowerCase().trim();
  if (extension === "pdf" && normalizedMimeType !== "application/pdf") throw new Error("Direct uploads must be PDF or ZIP files.");
  if (extension === "zip" && !ZIP_MIME_TYPES.has(normalizedMimeType)) throw new Error("Direct uploads must be PDF or ZIP files.");
  return { fileName, mimeType: normalizedMimeType, size: file.size };
}

export async function createPendingResourceUploadSlot(userId: number, file: ResourceFileMetadata) {
  const metadata = validateResourceFileMetadata(file);
  await ensurePrivateResourceBucket();
  const safeName = metadata.fileName.toLowerCase().replace(/[^a-z0-9.()-]+/g, "-");
  const storageKey = `pending/${userId}/${nanoid(18)}-${safeName}`;
  const { data, error } = await getSupabaseAdmin().storage.from(bucketName()).createSignedUploadUrl(storageKey);
  if (error || !data?.signedUrl) throw new Error("Unable to prepare secure document storage.");
  return { storageKey, signedUrl: data.signedUrl };
}

export async function verifyPendingResourceUpload(userId: number, file: UploadedResourceFile) {
  const metadata = validateResourceFileMetadata(file);
  const expectedPrefix = `pending/${userId}/`;
  if (!file.storageKey.startsWith(expectedPrefix) || file.storageKey.length > 500) throw new Error("The uploaded document does not belong to your secure upload session.");
  const { data, error } = await getSupabaseAdmin().storage.from(bucketName()).download(file.storageKey);
  if (error || !data) throw new Error("The document upload could not be verified. Please upload it again.");
  const buffer = Buffer.from(await data.arrayBuffer());
  try {
    validateResourceFile({ ...metadata, base64: buffer.toString("base64") });
  } catch (validationError) {
    await getSupabaseAdmin().storage.from(bucketName()).remove([file.storageKey]);
    throw validationError;
  }
  return { ...metadata, storageKey: file.storageKey };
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

export async function createPrivateDownloadUrl(key: string, downloadFileName?: string) {
  const { data, error } = await getSupabaseAdmin().storage.from(bucketName()).createSignedUrl(key, 60, downloadFileName ? { download: downloadFileName } : undefined);
  if (error || !data?.signedUrl) throw new Error("The document is not available for download.");
  return data.signedUrl;
}

export const resourceUploadPolicy = { maxBytes: MAX_DIRECT_UPLOAD_BYTES, acceptedExtensions: [".pdf", ".zip"], acceptedTypes: ["application/pdf", ...Array.from(ZIP_MIME_TYPES)] };
