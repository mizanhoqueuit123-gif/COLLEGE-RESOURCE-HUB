import postgres from "postgres";

const baseUrl = process.env.E2E_BASE_URL || "http://localhost:3000";
const email = process.env.LOCAL_ADMIN_EMAIL;
const password = process.env.LOCAL_ADMIN_PASSWORD;
const connectionString = process.env.SUPABASE_DB_URL;
const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucket = process.env.SUPABASE_STORAGE_BUCKET || "uit-resources";
if (!email || !password || !connectionString || !supabaseUrl || !serviceRoleKey) throw new Error("Local administrator and Supabase configuration are required.");

const sql = postgres(connectionString, { prepare: false, max: 1 });
let resourceId;
let fileKey;
try {
  const login = await fetch(`${baseUrl}/api/local-auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  if (!login.ok) throw new Error("Unable to establish a local administrator session.");
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error("Local administrator session cookie was not issued.");

  const callJsonApi = async (path, input) => {
    const response = await fetch(`${baseUrl}/api/trpc/${path}?batch=1`, { method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify({ 0: { json: input } }) });
    const contentType = response.headers.get("content-type") || "";
    const text = await response.text();
    if (!contentType.includes("application/json")) throw new Error(`Expected JSON from ${path}, received ${contentType || "unknown content"}.`);
    const body = JSON.parse(text);
    const error = body?.[0]?.error?.json?.message;
    if (!response.ok || error) throw new Error(error || `Request failed: ${path}`);
    return body?.[0]?.result?.data?.json;
  };
  const callJsonQuery = async (path, input) => {
    const encodedInput = encodeURIComponent(JSON.stringify({ 0: { json: input } }));
    const response = await fetch(`${baseUrl}/api/trpc/${path}?batch=1&input=${encodedInput}`, { headers: { cookie } });
    const contentType = response.headers.get("content-type") || "";
    const text = await response.text();
    if (!contentType.includes("application/json")) throw new Error(`Expected JSON from ${path}, received ${contentType || "unknown content"}.`);
    const body = JSON.parse(text);
    const error = body?.[0]?.error?.json?.message;
    if (!response.ok || error) throw new Error(error || `Request failed: ${path}`);
    return body?.[0]?.result?.data?.json;
  };

  let invalidSlotReturnedJson = false;
  try {
    await callJsonApi("student.createUploadSlot", { fileName: "invalid.exe", mimeType: "application/octet-stream", size: 12 });
  } catch (error) {
    invalidSlotReturnedJson = error instanceof Error && error.message.includes("PDF or ZIP");
  }
  if (!invalidSlotReturnedJson) throw new Error("The invalid upload-slot path did not return the expected structured JSON validation error.");

  const missingUploadMetadata = { fileName: "missing-upload.pdf", mimeType: "application/pdf", size: 32 };
  const missingUploadSlot = await callJsonApi("student.createUploadSlot", missingUploadMetadata);
  let missingUploadReturnedJson = false;
  try {
    await callJsonApi("student.submitResource", { title: "Missing storage object verification", branchId: 5, studyYearId: 3, semesterId: 5, subjectName: "Upload Capacity Validation", resourceTypeId: 7, academicYear: "2025-26", file: { ...missingUploadMetadata, storageKey: missingUploadSlot.storageKey } });
  } catch (error) {
    missingUploadReturnedJson = error instanceof Error && error.message.includes("could not be verified");
  }
  if (!missingUploadReturnedJson) throw new Error("The final submission failure path did not return the expected structured JSON validation error.");

  const pdf = Buffer.alloc(5 * 1024 * 1024);
  Buffer.from("%PDF-1.7\n% UIT 5 MB validation\n").copy(pdf);
  const metadata = { fileName: "five-megabytes.pdf", mimeType: "application/pdf", size: pdf.length };
  const slot = await callJsonApi("student.createUploadSlot", metadata);
  const transfer = await fetch(slot.signedUrl, { method: "PUT", headers: { "Content-Type": metadata.mimeType, "x-upsert": "false" }, body: pdf });
  if (!transfer.ok) throw new Error("The signed private-storage upload was rejected.");
  const submitted = await callJsonApi("student.submitResource", { title: "Five megabyte transport verification", branchId: 5, studyYearId: 3, semesterId: 5, subjectName: "Upload Capacity Validation", resourceTypeId: 7, academicYear: "2025-26", file: { ...metadata, storageKey: slot.storageKey } });
  resourceId = Number(submitted?.id);
  if (!resourceId) throw new Error("The 5 MB submission did not return a resource id.");

  const rows = await sql`SELECT file_key, file_size, status FROM resources WHERE id=${resourceId}`;
  fileKey = rows[0]?.file_key;
  if (!fileKey || rows[0]?.file_size !== pdf.length || rows[0]?.status !== "pending") throw new Error("The 5 MB submission was not persisted as a pending stored resource.");
  const dashboard = await callJsonQuery("student.dashboard", undefined);
  if (!dashboard?.recentUploads?.some(resource => resource.id === resourceId)) throw new Error("The signed-upload resource was not returned in the student dashboard history.");
  const preview = await callJsonApi("student.previewUpload", { resourceId });
  if (!preview?.url || preview.external !== false) throw new Error("The pending direct-file upload did not return an authorized signed preview URL.");
  console.log("Five megabyte PDF transport, validation, persistence, and storage verification passed.");
} finally {
  if (resourceId) {
    await sql`DELETE FROM resource_events WHERE resource_id=${resourceId}`;
    await sql`DELETE FROM bookmarks WHERE resource_id=${resourceId}`;
    await sql`DELETE FROM reports WHERE resource_id=${resourceId}`;
    await sql`DELETE FROM audit_logs WHERE entity_type='resource' AND entity_id=${String(resourceId)}`;
    await sql`DELETE FROM resources WHERE id=${resourceId}`;
  }
  if (fileKey && !fileKey.startsWith("external:")) {
    const objectPath = `${bucket}/${fileKey.split("/").map(encodeURIComponent).join("/")}`;
    const removal = await fetch(`${supabaseUrl}/storage/v1/object/${objectPath}`, { method: "DELETE", headers: { authorization: `Bearer ${serviceRoleKey}`, apikey: serviceRoleKey } });
    if (!removal.ok) throw new Error("The temporary 5 MB storage object could not be removed.");
  }
  await sql.end({ timeout: 5 });
}
