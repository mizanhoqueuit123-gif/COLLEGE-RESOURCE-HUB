import postgres from "postgres";

const baseUrl = process.env.E2E_BASE_URL || "http://localhost:3000";
const email = process.env.LOCAL_ADMIN_EMAIL;
const password = process.env.LOCAL_ADMIN_PASSWORD;
const connectionString = process.env.SUPABASE_DB_URL;
if (!email || !password || !connectionString) throw new Error("Local administrator and Supabase configuration are required.");

const sql = postgres(connectionString, { prepare: false, max: 1 });
let resourceId;
try {
  const login = await fetch(`${baseUrl}/api/local-auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  if (!login.ok) throw new Error("Unable to establish a local administrator session.");
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error("Local administrator session cookie was not issued.");
  const request = async (path, value, method = "POST") => {
    const input = JSON.stringify({ 0: { json: value } });
    const url = method === "GET" ? `${baseUrl}/api/trpc/${path}?batch=1&input=${encodeURIComponent(input)}` : `${baseUrl}/api/trpc/${path}?batch=1`;
    const response = await fetch(url, { method, headers: method === "GET" ? { cookie } : { "Content-Type": "application/json", cookie }, body: method === "GET" ? undefined : input });
    const body = await response.json();
    const error = body?.[0]?.error?.json?.message;
    if (!response.ok || error) throw new Error(error || `Request failed: ${path}`);
    return body?.[0]?.result?.data?.json;
  };

  const created = await request("student.submitResource", {
    title: "Manual subject workflow verification",
    branchId: 5,
    studyYearId: 3,
    semesterId: 5,
    subjectName: "Process Instrumentation Validation",
    resourceTypeId: 7,
    academicYear: "2025-26",
    externalLink: "https://drive.google.com/file/d/manual-subject-verification/view",
  });
  resourceId = Number(created?.id);
  if (!resourceId) throw new Error("Manual-subject submission did not return a resource id.");

  const row = await sql`SELECT subject_id, subject_name, status FROM resources WHERE id=${resourceId}`;
  if (row[0]?.subject_id !== null || row[0]?.subject_name !== "Process Instrumentation Validation" || row[0]?.status !== "pending") throw new Error("Typed subject was not persisted as an independent pending resource value.");
  const dashboard = await request("student.dashboard", undefined, "GET");
  if (!dashboard?.recentUploads?.some(resource => resource.id === resourceId)) throw new Error("Typed-subject resource is absent from the submitting student's recent upload history.");
  const pending = await request("management.pendingResources", undefined, "GET");
  if (!pending.some(resource => resource.id === resourceId && resource.subjectName === "Process Instrumentation Validation")) throw new Error("Typed-subject resource is absent from the pending review queue.");
  const ownerPreview = await request("student.previewUpload", { resourceId });
  if (ownerPreview?.url !== "https://drive.google.com/file/d/manual-subject-verification/view" || ownerPreview.external !== true) throw new Error("The upload owner could not preview the pending external resource.");
  const reviewerPreview = await request("management.previewPendingResource", { resourceId });
  if (reviewerPreview?.url !== ownerPreview.url || reviewerPreview.external !== true) throw new Error("The reviewer could not preview the pending external resource.");

  await request("management.reviewResource", { resourceId, status: "approved" });
  const approved = await sql`SELECT subject_name, status, visibility FROM resources WHERE id=${resourceId}`;
  if (approved[0]?.subject_name !== "Process Instrumentation Validation" || approved[0]?.status !== "approved" || approved[0]?.visibility !== "public") throw new Error("Typed subject was not preserved through approval.");
  const publicDetail = await request("public.resource", { slug: created.slug }, "GET");
  if (publicDetail?.subject?.name !== "Process Instrumentation Validation" || publicDetail?.subject?.code !== null) throw new Error("Approved public detail does not render the manual subject label without a subject table record.");
  const catalogue = await request("public.resources", { query: "Manual subject workflow verification", page: 1, pageSize: 12 }, "GET");
  if (!catalogue?.items?.some(resource => resource.id === resourceId && resource.subjectName === "Process Instrumentation Validation")) throw new Error("Approved public catalogue does not render the manual subject label.");
  const taxonomy = await request("public.taxonomy", undefined, "GET");
  if (!taxonomy?.approvedSubjects?.some(subject => subject.name === "Process Instrumentation Validation")) throw new Error("The approved typed subject is absent from the dynamic catalogue subject options.");
  const subjectFilteredCatalogue = await request("public.resources", { subjectName: "process instrumentation validation", page: 1, pageSize: 12 }, "GET");
  if (!subjectFilteredCatalogue?.items?.some(resource => resource.id === resourceId)) throw new Error("The dynamic subject filter does not return the approved typed-subject resource.");
  const pendingAfterApproval = await request("management.pendingResources", undefined, "GET");
  if (pendingAfterApproval.some(resource => resource.id === resourceId)) throw new Error("Approved resource remained in the pending review queue.");
  console.log("Typed subject submission, review, and persistence verification passed.");
} finally {
  if (resourceId) {
    await sql`DELETE FROM resource_events WHERE resource_id=${resourceId}`;
    await sql`DELETE FROM bookmarks WHERE resource_id=${resourceId}`;
    await sql`DELETE FROM reports WHERE resource_id=${resourceId}`;
    await sql`DELETE FROM audit_logs WHERE entity_type='resource' AND entity_id=${String(resourceId)}`;
    await sql`DELETE FROM resources WHERE id=${resourceId}`;
  }
  await sql.end({ timeout: 5 });
}
