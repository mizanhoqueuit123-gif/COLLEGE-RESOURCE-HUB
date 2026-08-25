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

  const pdf = Buffer.alloc(5 * 1024 * 1024);
  Buffer.from("%PDF-1.7\n% UIT 5 MB validation\n").copy(pdf);
  const input = { title: "Five megabyte transport verification", branchId: 5, studyYearId: 3, semesterId: 5, subjectName: "Upload Capacity Validation", resourceTypeId: 7, academicYear: "2025-26", file: { fileName: "five-megabytes.pdf", mimeType: "application/pdf", size: pdf.length, base64: pdf.toString("base64") } };
  const response = await fetch(`${baseUrl}/api/trpc/student.submitResource?batch=1`, { method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify({ 0: { json: input } }) });
  const body = await response.json();
  const error = body?.[0]?.error?.json?.message;
  if (!response.ok || error) throw new Error(error || "The 5 MB submission request was rejected.");
  resourceId = Number(body?.[0]?.result?.data?.json?.id);
  if (!resourceId) throw new Error("The 5 MB submission did not return a resource id.");

  const rows = await sql`SELECT file_key, file_size, status FROM resources WHERE id=${resourceId}`;
  fileKey = rows[0]?.file_key;
  if (!fileKey || rows[0]?.file_size !== pdf.length || rows[0]?.status !== "pending") throw new Error("The 5 MB submission was not persisted as a pending stored resource.");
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
