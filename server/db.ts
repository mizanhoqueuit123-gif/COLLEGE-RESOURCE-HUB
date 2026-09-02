import type { InsertUser, InstitutionRole, User } from "../drizzle/schema";
import { nanoid } from "nanoid";
import { getSupabaseSql } from "./supabase";
import { createPrivateDownloadUrl, validateExternalResourceUrl, verifyPendingResourceUpload, type UploadedResourceFile } from "./resourceStorage";

const publicStatus = "approved";
const publicVisibility = "public";
const asInt = (value: unknown) => Number(value ?? 0);
const publicHomeCacheTtlMs = 60_000;
type PublicHomeData = {
  stats: { branches: number; semesters: number; subjects: number; resources: number };
  branches: Array<{ id: number; code: string; name: string; slug: string; resourceCount: number; subjectCount: number }>;
  recent: Awaited<ReturnType<typeof listPublicResources>>;
  announcements: Array<{ id: number; title: string; slug: string; summary: string; publishedAt: Date | string | null }>;
  disclaimer: string | null;
};
let publicHomeCache: { expiresAt: number; value: PublicHomeData } | undefined;
function invalidatePublicHomeCache() { publicHomeCache = undefined; }

function isConfiguredSuperAdmin(email?: string | null) { return Boolean(email && process.env.SUPER_ADMIN_EMAIL && email.toLowerCase() === process.env.SUPER_ADMIN_EMAIL.toLowerCase()); }
export function getSuperAdminBootstrapStatus(email?: string | null) { return { configured: Boolean(process.env.SUPER_ADMIN_EMAIL), matchesAuthenticatedUser: isConfiguredSuperAdmin(email) }; }

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const sql = getSupabaseSql();
  const superAdmin = isConfiguredSuperAdmin(user.email);
  const role = superAdmin ? "admin" : user.role ?? "user";
  const institutionRole = superAdmin ? "super_admin" : user.institutionRole ?? "student";
  await sql`INSERT INTO users (open_id, name, email, login_method, role, institution_role, last_signed_in)
    VALUES (${user.openId}, ${user.name ?? null}, ${user.email ?? null}, ${user.loginMethod ?? null}, ${role}, ${institutionRole}, ${user.lastSignedIn ?? new Date()})
    ON CONFLICT (open_id) DO UPDATE SET name = COALESCE(EXCLUDED.name, users.name), email = COALESCE(EXCLUDED.email, users.email), login_method = COALESCE(EXCLUDED.login_method, users.login_method), last_signed_in = EXCLUDED.last_signed_in,
    role = CASE WHEN ${superAdmin} THEN 'admin'::user_role ELSE users.role END, institution_role = CASE WHEN ${superAdmin} THEN 'super_admin'::institution_role ELSE users.institution_role END`;
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> { const rows = await getSupabaseSql()<User[]>`SELECT id, open_id AS "openId", name, email, login_method AS "loginMethod", role, institution_role AS "institutionRole", branch_id AS "branchId", study_year_id AS "studyYearId", roll_number AS "rollNumber", profile_completed AS "profileCompleted", created_at AS "createdAt", updated_at AS "updatedAt", last_signed_in AS "lastSignedIn" FROM users WHERE open_id = ${openId} LIMIT 1`; return rows[0]; }

export async function getLocalLoginUser(email: string) {
  const rows = await getSupabaseSql()<Array<User & { passwordHash: string | null }>>`SELECT id, open_id AS "openId", name, email, login_method AS "loginMethod", password_hash AS "passwordHash", role, institution_role AS "institutionRole", branch_id AS "branchId", study_year_id AS "studyYearId", roll_number AS "rollNumber", profile_completed AS "profileCompleted", created_at AS "createdAt", updated_at AS "updatedAt", last_signed_in AS "lastSignedIn" FROM users WHERE LOWER(email)=LOWER(${email}) AND login_method='local' LIMIT 1`;
  return rows[0];
}

export async function createLocalAdminUser(input: { openId: string; email: string; name: string; passwordHash: string }) {
  const rows = await getSupabaseSql()<User[]>`INSERT INTO users (open_id,name,email,login_method,password_hash,role,institution_role,last_signed_in,profile_completed) VALUES (${input.openId},${input.name},${input.email},'local',${input.passwordHash},'admin','super_admin',NOW(),true) RETURNING id, open_id AS "openId", name, email, login_method AS "loginMethod", role, institution_role AS "institutionRole", branch_id AS "branchId", study_year_id AS "studyYearId", roll_number AS "rollNumber", profile_completed AS "profileCompleted", created_at AS "createdAt", updated_at AS "updatedAt", last_signed_in AS "lastSignedIn"`;
  return rows[0];
}

export async function markLocalUserSignedIn(userId: number) { await getSupabaseSql()`UPDATE users SET last_signed_in=NOW() WHERE id=${userId}`; }

export async function ensureBootstrapRole(user: User) { if (!isConfiguredSuperAdmin(user.email) || user.institutionRole === "super_admin") return user; await getSupabaseSql()`UPDATE users SET role = 'admin', institution_role = 'super_admin' WHERE id = ${user.id}`; return { ...user, role: "admin" as const, institutionRole: "super_admin" as const }; }

export type PublicResourceFilters = { query?: string; branchSlug?: string; studyYearId?: number; semesterId?: number; subjectName?: string; resourceTypeSlug?: string; importantOnly?: boolean; order?: "recent" | "popular"; limit?: number; offset?: number };
type PublicResourceRow = { id: number; mimeType: string | null; fileKey: string | null; fileName: string | null; [key: string]: any };

export async function listPublicResources(filters: PublicResourceFilters = {}, userId?: number, includeSignedUrls = false): Promise<Array<Record<string, any>>> {
  const sql = getSupabaseSql(); const query = filters.query?.trim() || null; const limit = filters.limit ?? 12; const offset = filters.offset ?? 0;
  const rows = await sql<PublicResourceRow[]>`SELECT r.id, r.title, r.slug, r.description, r.academic_year AS "academicYear", r.mime_type AS "mimeType", r.file_key AS "fileKey", r.file_name AS "fileName", r.view_count AS "viewCount", r.download_count AS "downloadCount", r.is_important AS "isImportant", r.created_at AS "createdAt", b.code AS "branchCode", b.name AS "branchName", b.slug AS "branchSlug", r.subject_name AS "subjectName", s.code AS "subjectCode", s.slug AS "subjectSlug", se.label AS "semesterLabel", y.label AS "studyYearLabel", rt.name AS "resourceTypeName", rt.slug AS "resourceTypeSlug", (SELECT COUNT(*)::int FROM resource_helpful_votes hv WHERE hv.resource_id=r.id) AS "helpfulCount", (${userId ?? null}::int IS NOT NULL AND EXISTS (SELECT 1 FROM bookmarks bm WHERE bm.resource_id=r.id AND bm.user_id=${userId ?? null})) AS "isBookmarked", (${userId ?? null}::int IS NOT NULL AND EXISTS (SELECT 1 FROM resource_helpful_votes hv WHERE hv.resource_id=r.id AND hv.user_id=${userId ?? null})) AS "isHelpful", COALESCE(ARRAY(SELECT t.name FROM resource_tags rtags JOIN tags t ON t.id=rtags.tag_id WHERE rtags.resource_id=r.id ORDER BY t.name), ARRAY[]::varchar[]) AS "tags"
    FROM resources r JOIN branches b ON b.id=r.branch_id LEFT JOIN subjects s ON s.id=r.subject_id JOIN semesters se ON se.id=r.semester_id JOIN study_years y ON y.id=r.study_year_id JOIN resource_types rt ON rt.id=r.resource_type_id
    WHERE r.status=${publicStatus} AND r.visibility=${publicVisibility} AND (${filters.branchSlug ?? null}::text IS NULL OR b.slug=${filters.branchSlug ?? null}) AND (${filters.studyYearId ?? null}::int IS NULL OR r.study_year_id=${filters.studyYearId ?? null}) AND (${filters.semesterId ?? null}::int IS NULL OR r.semester_id=${filters.semesterId ?? null}) AND (${filters.subjectName ?? null}::text IS NULL OR LOWER(TRIM(r.subject_name))=LOWER(TRIM(${filters.subjectName ?? null}))) AND (${filters.resourceTypeSlug ?? null}::text IS NULL OR rt.slug=${filters.resourceTypeSlug ?? null}) AND (${filters.importantOnly ?? false} = false OR r.is_important = true) AND (${query}::text IS NULL OR r.title ILIKE '%' || ${query} || '%' OR COALESCE(r.description,'') ILIKE '%' || ${query} || '%' OR r.subject_name ILIKE '%' || ${query} || '%' OR COALESCE(s.code,'') ILIKE '%' || ${query} || '%')
    ORDER BY ${filters.order === "popular" ? sql`r.download_count DESC, r.view_count DESC` : sql`r.created_at DESC`} LIMIT ${limit} OFFSET ${offset}`;
  if (!includeSignedUrls) return rows.map(({ fileKey: _fileKey, fileName: _fileName, ...resource }) => resource);
  return Promise.all(rows.map(async ({ fileKey, fileName, ...resource }) => ({ ...resource, signedUrl: resource.mimeType === "application/pdf" && fileKey ? await createPrivateDownloadUrl(fileKey) : undefined, fileName })));
}

export async function getPublicHomeData(): Promise<PublicHomeData> {
  if (publicHomeCache && publicHomeCache.expiresAt > Date.now()) return publicHomeCache.value;
  const sql = getSupabaseSql();
  const [statsRows, branchRows, recent, announcementRows, disclaimerRows] = await Promise.all([
    sql`SELECT (SELECT COUNT(*) FROM branches WHERE is_active=true)::int AS branches, (SELECT COUNT(*) FROM semesters WHERE is_active=true)::int AS semesters, (SELECT COUNT(*) FROM subjects WHERE is_active=true)::int AS subjects, (SELECT COUNT(*) FROM resources WHERE status=${publicStatus} AND visibility=${publicVisibility})::int AS resources`,
    sql`SELECT b.id,b.code,b.name,b.slug,(SELECT COUNT(*) FROM resources r WHERE r.branch_id=b.id AND r.status=${publicStatus} AND r.visibility=${publicVisibility})::int AS "resourceCount",(SELECT COUNT(*) FROM subjects s WHERE s.branch_id=b.id AND s.is_active=true)::int AS "subjectCount" FROM branches b WHERE b.is_active=true ORDER BY b.display_order`,
    listPublicResources({ order: "recent", limit: 4 }),
    sql`SELECT id,title,slug,summary,published_at AS "publishedAt" FROM announcements WHERE is_published=true ORDER BY published_at DESC NULLS LAST LIMIT 3`,
    sql`SELECT value FROM settings WHERE key='footer_disclaimer' LIMIT 1`,
  ]);
  const stats = statsRows[0] ?? { branches: 0, semesters: 0, subjects: 0, resources: 0 };
  const value: PublicHomeData = { stats: { branches: asInt(stats.branches), semesters: asInt(stats.semesters), subjects: asInt(stats.subjects), resources: asInt(stats.resources) }, branches: branchRows as unknown as PublicHomeData["branches"], recent, announcements: announcementRows as unknown as PublicHomeData["announcements"], disclaimer: disclaimerRows[0]?.value ?? null };
  publicHomeCache = { value, expiresAt: Date.now() + publicHomeCacheTtlMs };
  return value;
}

export async function getPublicResourceBySlug(slug: string, userId?: number) {
  const rows = await getSupabaseSql()`SELECT r.*, b.id AS branch_id_ref,b.code AS branch_code,b.name AS branch_name,b.slug AS branch_slug,s.id AS subject_id_ref,s.code AS subject_code,s.slug AS subject_slug,se.id AS semester_id_ref,se.label AS semester_label,y.id AS study_year_id_ref,y.label AS study_year_label,rt.id AS resource_type_id_ref,rt.name AS resource_type_name,rt.slug AS resource_type_slug,(SELECT COUNT(*)::int FROM resource_helpful_votes hv WHERE hv.resource_id=r.id) AS helpful_count,(${userId ?? null}::int IS NOT NULL AND EXISTS (SELECT 1 FROM bookmarks bm WHERE bm.resource_id=r.id AND bm.user_id=${userId ?? null})) AS is_bookmarked,(${userId ?? null}::int IS NOT NULL AND EXISTS (SELECT 1 FROM resource_helpful_votes hv WHERE hv.resource_id=r.id AND hv.user_id=${userId ?? null})) AS is_helpful FROM resources r JOIN branches b ON b.id=r.branch_id LEFT JOIN subjects s ON s.id=r.subject_id JOIN semesters se ON se.id=r.semester_id JOIN study_years y ON y.id=r.study_year_id JOIN resource_types rt ON rt.id=r.resource_type_id WHERE r.status=${publicStatus} AND r.visibility=${publicVisibility} AND r.slug=${slug} LIMIT 1`;
  const row = rows[0]; if (!row) return undefined;
  return { resource: { id: row.id, title: row.title, slug: row.slug, description: row.description, academicYear: row.academic_year, fileKey: row.file_key, fileName: row.file_name, fileSize: row.file_size, mimeType: row.mime_type, viewCount: row.view_count, downloadCount: row.download_count, helpfulCount: asInt(row.helpful_count), isBookmarked: Boolean(row.is_bookmarked), isHelpful: Boolean(row.is_helpful), isImportant: row.is_important, createdAt: row.created_at }, branch: { id: row.branch_id_ref, code: row.branch_code, name: row.branch_name, slug: row.branch_slug }, subject: { id: row.subject_id_ref, code: row.subject_code, name: row.subject_name, slug: row.subject_slug }, semester: { id: row.semester_id_ref, label: row.semester_label }, studyYear: { id: row.study_year_id_ref, label: row.study_year_label }, resourceType: { id: row.resource_type_id_ref, name: row.resource_type_name, slug: row.resource_type_slug } };
}

export async function recordResourceEvent(resourceId: number, eventType: "view" | "download", userId?: number) { const sql = getSupabaseSql(); return sql.begin(async tx => { const allowed = await tx`SELECT id FROM resources WHERE id=${resourceId} AND status=${publicStatus} AND visibility=${publicVisibility} LIMIT 1`; if (!allowed[0]) return false; await tx`INSERT INTO resource_events (resource_id,user_id,event_type) VALUES (${resourceId},${userId ?? null},${eventType})`; if (eventType === "view") await tx`UPDATE resources SET view_count=view_count+1 WHERE id=${resourceId}`; else await tx`UPDATE resources SET download_count=download_count+1 WHERE id=${resourceId}`; return true; }); }
export async function toggleBookmark(userId: number, resourceId: number) { const sql = getSupabaseSql(); const existing = await sql`SELECT id FROM bookmarks WHERE user_id=${userId} AND resource_id=${resourceId} LIMIT 1`; if (existing[0]) { await sql`DELETE FROM bookmarks WHERE id=${existing[0].id}`; return { bookmarked: false }; } const inserted = await sql`INSERT INTO bookmarks (user_id,resource_id) SELECT ${userId},${resourceId} WHERE EXISTS (SELECT 1 FROM resources WHERE id=${resourceId} AND status=${publicStatus} AND visibility=${publicVisibility}) RETURNING id`; if (!inserted[0]) throw new Error("Approved resource not found."); return { bookmarked: true }; }
export async function toggleHelpfulVote(userId: number, resourceId: number) { const sql = getSupabaseSql(); const existing = await sql`SELECT id FROM resource_helpful_votes WHERE user_id=${userId} AND resource_id=${resourceId} LIMIT 1`; if (existing[0]) { await sql`DELETE FROM resource_helpful_votes WHERE id=${existing[0].id}`; const count = await sql`SELECT COUNT(*)::int AS count FROM resource_helpful_votes WHERE resource_id=${resourceId}`; return { helpful: false, helpfulCount: asInt(count[0]?.count) }; } const inserted = await sql`INSERT INTO resource_helpful_votes (user_id,resource_id) SELECT ${userId},${resourceId} WHERE EXISTS (SELECT 1 FROM resources WHERE id=${resourceId} AND status=${publicStatus} AND visibility=${publicVisibility}) RETURNING id`; if (!inserted[0]) throw new Error("Approved resource not found."); const count = await sql`SELECT COUNT(*)::int AS count FROM resource_helpful_votes WHERE resource_id=${resourceId}`; return { helpful: true, helpfulCount: asInt(count[0]?.count) }; }
export async function reviewResource(actorId: number, resourceId: number, status: "approved" | "rejected" | "archived" | "deleted", rejectionReason?: string) {
  const sql = getSupabaseSql();
  const [actor] = await sql<Array<{ institutionRole: string }>>`SELECT institution_role AS "institutionRole" FROM users WHERE id=${actorId} LIMIT 1`;
  if (actor?.institutionRole !== "super_admin") throw new Error("Only the Super Admin can review or approve resources.");
  const rows = status === "approved"
    ? await sql`UPDATE resources SET status=${status},visibility='public',reviewed_by=${actorId},reviewed_at=NOW(),rejection_reason=NULL WHERE id=${resourceId} AND status='pending' RETURNING id`
    : await sql`UPDATE resources SET status=${status},visibility='private',reviewed_by=${actorId},reviewed_at=NOW(),rejection_reason=${status === "rejected" ? rejectionReason ?? null : null} WHERE id=${resourceId} RETURNING id`;
  if (!rows[0]) throw new Error(status === "approved" ? "Only pending resources can be approved." : "Resource not found.");
  await writeAuditLog(actorId, `resource.${status}`, "resource", String(resourceId), { rejectionReason });
}
export async function removeResource(actorId: number, resourceId: number) {
  const rows = await getSupabaseSql()<Array<{ id: number; status: string; fileName: string }>>`
    DELETE FROM resources
    WHERE id=${resourceId} AND status IN ('pending','approved')
    RETURNING id,status,file_name AS "fileName"
  `;
  if (!rows[0]) throw new Error("Only pending or approved resources can be removed.");
  await writeAuditLog(actorId, "resource.removed", "resource", String(resourceId), { priorStatus: rows[0].status, fileName: rows[0].fileName, storageReferenceRemoved: true });
  return rows[0];
}
export async function publishAnnouncement(actorId: number, id: number, isPublished: boolean) {
  const rows = await getSupabaseSql()`UPDATE announcements SET is_published=${isPublished},published_at=${isPublished ? new Date() : null},updated_at=NOW() WHERE id=${id} RETURNING id,title,is_published AS "isPublished",published_at AS "publishedAt"`;
  if (!rows[0]) throw new Error("Announcement not found.");
  invalidatePublicHomeCache();
  await writeAuditLog(actorId, isPublished ? "announcement.published" : "announcement.unpublished", "announcement", String(id));
  return rows[0];
}
export async function updateFooterDisclaimer(actorId: number, value: string) { await getSupabaseSql()`INSERT INTO settings (key,value,updated_by) VALUES ('footer_disclaimer',${value},${actorId}) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_by=EXCLUDED.updated_by`; invalidatePublicHomeCache(); await writeAuditLog(actorId, "settings.footer_disclaimer_updated", "setting", "footer_disclaimer"); }
export async function getRequireLoginForDownloads() {
  const rows = await getSupabaseSql()`SELECT value FROM settings WHERE key='require_login_for_downloads' LIMIT 1`;
  return rows[0]?.value !== "false";
}
export async function updateRequireLoginForDownloads(actorId: number, requireLogin: boolean) {
  await getSupabaseSql()`INSERT INTO settings (key,value,updated_by) VALUES ('require_login_for_downloads',${requireLogin ? "true" : "false"},${actorId}) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_by=EXCLUDED.updated_by`;
  await writeAuditLog(actorId, "settings.download_login_policy_updated", "setting", "require_login_for_downloads", { requireLogin });
}
export async function writeAuditLog(actorId: number | undefined, action: string, entityType: string, entityId?: string, detail?: Record<string, unknown>) { await getSupabaseSql()`INSERT INTO audit_logs (actor_id,action,entity_type,entity_id,detail) VALUES (${actorId ?? null},${action},${entityType},${entityId ?? null},${JSON.stringify(detail ?? null)}::jsonb)`; }

export async function getStudentDashboard(userId: number) {
  const sql = getSupabaseSql();
  const bookmarks = await sql`SELECT COUNT(*)::int AS count FROM bookmarks WHERE user_id=${userId}`;
  const uploads = await sql`SELECT COUNT(*)::int AS count FROM resources WHERE uploaded_by=${userId}`;
  const downloads = await sql`SELECT COUNT(*)::int AS count FROM resource_events WHERE user_id=${userId} AND event_type='download'`;
  const reports = await sql`SELECT COUNT(*)::int AS count FROM reports WHERE reported_by=${userId} AND status IN ('open','reviewing')`;
  const recentUploads = await sql`SELECT id,title,slug,status,file_name AS "fileName",file_key LIKE 'external:%' AS "isExternal",created_at AS "createdAt" FROM resources WHERE uploaded_by=${userId} ORDER BY created_at DESC LIMIT 5`;
  return { bookmarks: asInt(bookmarks[0]?.count), uploads: asInt(uploads[0]?.count), downloads: asInt(downloads[0]?.count), openReports: asInt(reports[0]?.count), recentUploads };
}
export async function getMyUploads(userId: number) {
  return getSupabaseSql()`SELECT r.id,r.title,r.slug,r.status,r.rejection_reason AS "rejectionReason",r.file_name AS "fileName",r.file_key LIKE 'external:%' AS "isExternal",r.created_at AS "createdAt",r.subject_name AS "subjectName",b.code AS "branchCode",se.label AS "semesterLabel",rt.name AS "resourceTypeName" FROM resources r JOIN branches b ON b.id=r.branch_id JOIN semesters se ON se.id=r.semester_id JOIN resource_types rt ON rt.id=r.resource_type_id WHERE r.uploaded_by=${userId} ORDER BY r.created_at DESC`;
}

export async function getAdminDashboard() {
  const sql = getSupabaseSql();
  const resources = await sql`SELECT COUNT(*)::int AS count FROM resources WHERE status='approved' AND visibility='public'`;
  const pending = await sql`SELECT COUNT(*)::int AS count FROM resources WHERE status='pending'`;
  const views = await sql`SELECT COUNT(*)::int AS count FROM resource_events WHERE event_type='view'`;
  const downloads = await sql`SELECT COUNT(*)::int AS count FROM resource_events WHERE event_type='download'`;
  const activeUsers = await sql`SELECT COUNT(*)::int AS count FROM users WHERE last_signed_in >= NOW() - INTERVAL '30 days'`;
  const reports = await sql`SELECT COUNT(*)::int AS count FROM reports WHERE status IN ('open','reviewing')`;
  const branches = await sql`SELECT b.code,b.name,COUNT(r.id) FILTER (WHERE r.status='approved' AND r.visibility='public')::int AS "resourceCount" FROM branches b LEFT JOIN resources r ON r.branch_id=b.id WHERE b.is_active=true GROUP BY b.id,b.code,b.name,b.display_order ORDER BY "resourceCount" DESC,b.display_order LIMIT 6`;
  const resourceTypes = await sql`SELECT rt.name,rt.slug,COUNT(r.id) FILTER (WHERE r.status='approved' AND r.visibility='public')::int AS "resourceCount" FROM resource_types rt LEFT JOIN resources r ON r.resource_type_id=rt.id WHERE rt.is_active=true GROUP BY rt.id,rt.name,rt.slug,rt.display_order ORDER BY "resourceCount" DESC,rt.display_order LIMIT 6`;
  const uploads = await sql`SELECT COUNT(*)::int AS count FROM resources WHERE created_at >= NOW() - INTERVAL '30 days'`;
  return { approvedResources: asInt(resources[0]?.count), pendingResources: asInt(pending[0]?.count), views: asInt(views[0]?.count), downloads: asInt(downloads[0]?.count), activeUsers: asInt(activeUsers[0]?.count), openReports: asInt(reports[0]?.count), uploadsLast30Days: asInt(uploads[0]?.count), branches, resourceTypes };
}

export async function listPendingResources() {
  return getSupabaseSql()`SELECT r.id,r.title,r.slug,r.subject_name AS "subjectName",r.file_name AS "fileName",r.file_key LIKE 'external:%' AS "isExternal",r.created_at AS "createdAt",u.name AS "uploadedByName",u.email AS "uploadedByEmail",b.code AS "branchCode",s.code AS "subjectCode",rt.name AS "resourceTypeName" FROM resources r JOIN users u ON u.id=r.uploaded_by JOIN branches b ON b.id=r.branch_id LEFT JOIN subjects s ON s.id=r.subject_id JOIN resource_types rt ON rt.id=r.resource_type_id WHERE r.status='pending' ORDER BY r.created_at ASC LIMIT 50`;
}
export async function listApprovedResourcesForManagement() {
  return getSupabaseSql()`SELECT r.id,r.title,r.slug,r.subject_name AS "subjectName",r.file_name AS "fileName",r.file_key LIKE 'external:%' AS "isExternal",r.created_at AS "createdAt",u.name AS "uploadedByName",u.email AS "uploadedByEmail",b.code AS "branchCode",rt.name AS "resourceTypeName" FROM resources r JOIN users u ON u.id=r.uploaded_by JOIN branches b ON b.id=r.branch_id JOIN resource_types rt ON rt.id=r.resource_type_id WHERE r.status='approved' AND r.visibility='public' ORDER BY r.created_at DESC LIMIT 100`;
}

const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
export async function submitResource(userId: number, input: { title: string; description?: string; branchId: number; studyYearId: number; semesterId: number; subjectName: string; resourceTypeId: number; academicYear: string; file?: UploadedResourceFile; externalLink?: string }) {
  const sql = getSupabaseSql();
  const taxonomy = await sql`SELECT b.id FROM branches b WHERE b.id=${input.branchId} AND b.is_active=true AND EXISTS (SELECT 1 FROM study_years y WHERE y.id=${input.studyYearId} AND y.is_active=true) AND EXISTS (SELECT 1 FROM semesters sem WHERE sem.id=${input.semesterId} AND sem.is_active=true) AND EXISTS (SELECT 1 FROM resource_types rt WHERE rt.id=${input.resourceTypeId} AND rt.is_active=true)`;
  if (!taxonomy[0]) throw new Error("The selected branch, study year, semester, or resource type is not active.");
  if (Boolean(input.file) === Boolean(input.externalLink)) throw new Error("Provide either a direct PDF/ZIP upload or an external resource link.");
  const externalLink = input.externalLink ? validateExternalResourceUrl(input.externalLink) : null;
  const uploadedFile = input.file ? await verifyPendingResourceUpload(userId, input.file) : null;
  const fileKey = externalLink ? `external:${externalLink}` : uploadedFile!.storageKey;
  const fileName = externalLink ? "External Google Drive / OneDrive resource" : uploadedFile!.fileName;
  const fileSize = externalLink ? 0 : uploadedFile!.size;
  const mimeType = externalLink ? "text/uri-list" : uploadedFile!.mimeType;
  const slug = `${slugify(input.title)}-${nanoid(8).toLowerCase()}`;
  const subjectName = input.subjectName.trim().replace(/\s+/g, " ");
  const rows = await sql`INSERT INTO resources (title,slug,description,subject_id,subject_name,branch_id,study_year_id,semester_id,resource_type_id,academic_year,file_key,file_name,file_size,mime_type,status,visibility,uploaded_by) VALUES (${input.title},${slug},${input.description ?? null},${null},${subjectName},${input.branchId},${input.studyYearId},${input.semesterId},${input.resourceTypeId},${input.academicYear},${fileKey},${fileName},${fileSize},${mimeType},'pending','private',${userId}) RETURNING id,slug`;
  await writeAuditLog(userId, "resource.submitted", "resource", String(rows[0].id), externalLink ? { subjectName, externalLink, storageUsed: false } : { subjectName, fileName, mimeType, size: fileSize, storageUsed: true });
  return rows[0];
}

export async function createResourceReport(userId: number, resourceId: number, reason: string, details?: string) {
  const rows = await getSupabaseSql()`INSERT INTO reports (resource_id,reported_by,reason,details) SELECT ${resourceId},${userId},${reason},${details ?? null} WHERE EXISTS (SELECT 1 FROM resources WHERE id=${resourceId} AND status='approved' AND visibility='public') RETURNING id`;
  if (!rows[0]) throw new Error("Approved resource not found.");
  await writeAuditLog(userId, "resource.reported", "resource", String(resourceId), { reason });
  return rows[0];
}

export async function createMaterialRequest(userId: number, input: { title: string; subjectName: string; branchId?: number; studyYearId?: number; semesterId?: number; details?: string }) {
  const sql = getSupabaseSql();
  const checks = await sql`SELECT (${input.branchId ?? null}::int IS NULL OR EXISTS (SELECT 1 FROM branches WHERE id=${input.branchId ?? null} AND is_active=true)) AS branch_ok, (${input.studyYearId ?? null}::int IS NULL OR EXISTS (SELECT 1 FROM study_years WHERE id=${input.studyYearId ?? null} AND is_active=true)) AS year_ok, (${input.semesterId ?? null}::int IS NULL OR EXISTS (SELECT 1 FROM semesters WHERE id=${input.semesterId ?? null} AND is_active=true)) AS semester_ok`;
  if (!checks[0]?.branch_ok || !checks[0]?.year_ok || !checks[0]?.semester_ok) throw new Error("The selected academic context is not available.");
  const rows = await sql`INSERT INTO material_requests (requested_by,title,subject_name,branch_id,study_year_id,semester_id,details) VALUES (${userId},${input.title},${input.subjectName},${input.branchId ?? null},${input.studyYearId ?? null},${input.semesterId ?? null},${input.details ?? null}) RETURNING id,title,subject_name AS "subjectName",status,created_at AS "createdAt"`;
  await writeAuditLog(userId, "material_request.created", "material_request", String(rows[0].id), { subjectName: input.subjectName, branchId: input.branchId, studyYearId: input.studyYearId, semesterId: input.semesterId });
  return rows[0];
}

export async function getStudentBookmarks(userId: number) {
  return getSupabaseSql()`SELECT r.id,r.title,r.slug,r.description,r.academic_year AS "academicYear",r.mime_type AS "mimeType",r.view_count AS "viewCount",r.download_count AS "downloadCount",r.is_important AS "isImportant",r.created_at AS "createdAt",b.code AS "branchCode",b.name AS "branchName",b.slug AS "branchSlug",r.subject_name AS "subjectName",s.code AS "subjectCode",s.slug AS "subjectSlug",se.label AS "semesterLabel",y.label AS "studyYearLabel",rt.name AS "resourceTypeName",rt.slug AS "resourceTypeSlug",(SELECT COUNT(*)::int FROM resource_helpful_votes hv WHERE hv.resource_id=r.id) AS "helpfulCount",true AS "isBookmarked",EXISTS (SELECT 1 FROM resource_helpful_votes hv WHERE hv.resource_id=r.id AND hv.user_id=${userId}) AS "isHelpful",COALESCE(ARRAY(SELECT t.name FROM resource_tags rtags JOIN tags t ON t.id=rtags.tag_id WHERE rtags.resource_id=r.id ORDER BY t.name), ARRAY[]::varchar[]) AS "tags" FROM bookmarks bm JOIN resources r ON r.id=bm.resource_id JOIN branches b ON b.id=r.branch_id LEFT JOIN subjects s ON s.id=r.subject_id JOIN semesters se ON se.id=r.semester_id JOIN study_years y ON y.id=r.study_year_id JOIN resource_types rt ON rt.id=r.resource_type_id WHERE bm.user_id=${userId} AND r.status='approved' AND r.visibility='public' ORDER BY bm.created_at DESC`;
}

export async function getSignedResourceDownload(userId: number, resourceId: number) {
  const rows = await getSupabaseSql()`SELECT file_key AS "fileKey",file_name AS "fileName" FROM resources WHERE id=${resourceId} AND status='approved' AND visibility='public' LIMIT 1`;
  if (!rows[0]) throw new Error("Approved resource not found.");
  await recordResourceEvent(resourceId, "download", userId);
  if (rows[0].fileKey.startsWith("external:")) return { url: validateExternalResourceUrl(rows[0].fileKey.slice("external:".length)), fileName: rows[0].fileName };
  return { url: await createPrivateDownloadUrl(rows[0].fileKey, rows[0].fileName), fileName: rows[0].fileName };
}

export async function getPublicResourceDownload(resourceId: number) {
  if (await getRequireLoginForDownloads()) throw new Error("Login is required to download this resource.");
  const rows = await getSupabaseSql()`SELECT file_key AS "fileKey",file_name AS "fileName" FROM resources WHERE id=${resourceId} AND status='approved' AND visibility='public' LIMIT 1`;
  if (!rows[0]) throw new Error("Approved resource not found.");
  await recordResourceEvent(resourceId, "download", undefined);
  if (rows[0].fileKey.startsWith("external:")) return { url: validateExternalResourceUrl(rows[0].fileKey.slice("external:".length)), fileName: rows[0].fileName };
  return { url: await createPrivateDownloadUrl(rows[0].fileKey, rows[0].fileName), fileName: rows[0].fileName };
}

type ResourceViewRow = { fileKey: string; fileName: string; mimeType: string };
async function getResourceView(resourceId: number, userId?: number, requirePublicAccess = false) {
  if (requirePublicAccess && await getRequireLoginForDownloads()) throw new Error("Login is required to view this resource.");
  const rows = await getSupabaseSql()<ResourceViewRow[]>`SELECT file_key AS "fileKey",file_name AS "fileName",mime_type AS "mimeType" FROM resources WHERE id=${resourceId} AND status='approved' AND visibility='public' LIMIT 1`;
  if (!rows[0]) throw new Error("Approved resource not found.");
  if (rows[0].mimeType !== "application/pdf") throw new Error("In-browser viewing is available for PDF resources only.");
  await recordResourceEvent(resourceId, "view", userId);
  if (rows[0].fileKey.startsWith("external:")) return { url: validateExternalResourceUrl(rows[0].fileKey.slice("external:".length)), fileName: rows[0].fileName, external: true };
  return { url: await createPrivateDownloadUrl(rows[0].fileKey), fileName: rows[0].fileName, external: false };
}
export async function getSignedResourceView(userId: number, resourceId: number) { return getResourceView(resourceId, userId); }
export async function getPublicResourceView(resourceId: number) { return getResourceView(resourceId, undefined, true); }

type PreviewRow = { fileKey: string; fileName: string };
async function createResourcePreview(row: PreviewRow) {
  if (row.fileKey.startsWith("external:")) return { url: validateExternalResourceUrl(row.fileKey.slice("external:".length)), fileName: row.fileName, external: true };
  return { url: await createPrivateDownloadUrl(row.fileKey), fileName: row.fileName, external: false };
}

export async function getOwnedResourcePreview(userId: number, resourceId: number) {
  const rows = await getSupabaseSql()<PreviewRow[]>`SELECT file_key AS "fileKey",file_name AS "fileName" FROM resources WHERE id=${resourceId} AND uploaded_by=${userId} AND status <> 'deleted' LIMIT 1`;
  if (!rows[0]) throw new Error("This uploaded resource is not available for preview.");
  return createResourcePreview(rows[0]);
}

export async function getPendingResourcePreview(resourceId: number) {
  const rows = await getSupabaseSql()<PreviewRow[]>`SELECT file_key AS "fileKey",file_name AS "fileName" FROM resources WHERE id=${resourceId} AND status='pending' LIMIT 1`;
  if (!rows[0]) throw new Error("Pending resource not found.");
  return createResourcePreview(rows[0]);
}

export async function listPublicSitemapResources() {
  return getSupabaseSql()`SELECT slug,updated_at AS "updatedAt" FROM resources WHERE status='approved' AND visibility='public' ORDER BY updated_at DESC`;
}

export async function getAcademicTaxonomy() {
  const sql = getSupabaseSql();
  const branches = await sql`SELECT id,code,name,slug FROM branches WHERE is_active=true ORDER BY display_order`;
  const studyYears = await sql`SELECT id,year_number AS "yearNumber",label FROM study_years WHERE is_active=true ORDER BY display_order`;
  const semesters = await sql`SELECT id,semester_number AS "semesterNumber",label FROM semesters WHERE is_active=true ORDER BY display_order`;
  const resourceTypes = await sql`SELECT id,name,slug FROM resource_types WHERE is_active=true ORDER BY display_order`;
  const subjects = await sql`SELECT id,branch_id AS "branchId",study_year_id AS "studyYearId",semester_id AS "semesterId",code,name,slug FROM subjects WHERE is_active=true ORDER BY name`;
  const approvedSubjects = await sql`SELECT MIN(TRIM(subject_name)) AS name FROM resources WHERE status=${publicStatus} AND visibility=${publicVisibility} AND NULLIF(TRIM(subject_name),'') IS NOT NULL GROUP BY LOWER(TRIM(subject_name)) ORDER BY LOWER(MIN(TRIM(subject_name)))`;
  return { branches, studyYears, semesters, resourceTypes, subjects, approvedSubjects };
}

export async function updateStudentProfile(userId: number, input: { name?: string; rollNumber?: string; branchId?: number; studyYearId?: number }) {
  const sql = getSupabaseSql();
  if (input.branchId || input.studyYearId) {
    const availability = await sql`SELECT (SELECT COUNT(*) FROM branches WHERE id=${input.branchId ?? null} AND is_active=true)::int AS branches,(SELECT COUNT(*) FROM study_years WHERE id=${input.studyYearId ?? null} AND is_active=true)::int AS years`;
    if ((input.branchId && asInt(availability[0]?.branches) !== 1) || (input.studyYearId && asInt(availability[0]?.years) !== 1)) throw new Error("The selected academic profile values are not available.");
  }
  const rows = await sql`UPDATE users SET name=COALESCE(${input.name ?? null},name),roll_number=COALESCE(${input.rollNumber ?? null},roll_number),branch_id=COALESCE(${input.branchId ?? null},branch_id),study_year_id=COALESCE(${input.studyYearId ?? null},study_year_id),profile_completed=CASE WHEN COALESCE(${input.branchId ?? null},branch_id) IS NOT NULL AND COALESCE(${input.studyYearId ?? null},study_year_id) IS NOT NULL THEN true ELSE profile_completed END WHERE id=${userId} RETURNING id,name,roll_number AS "rollNumber",branch_id AS "branchId",study_year_id AS "studyYearId",profile_completed AS "profileCompleted"`;
  await writeAuditLog(userId, "profile.updated", "user", String(userId));
  return rows[0];
}

export async function createBranch(actorId: number, input: { code: string; name: string }) {
  const slug = slugify(input.code);
  const rows = await getSupabaseSql()`INSERT INTO branches (code,name,slug,display_order) VALUES (${input.code.toUpperCase()},${input.name},${slug},COALESCE((SELECT MAX(display_order)+1 FROM branches),1)) RETURNING id,code,name,slug`;
  await writeAuditLog(actorId, "taxonomy.branch_created", "branch", String(rows[0].id));
  return rows[0];
}

export async function createSubject(actorId: number, input: { code: string; name: string; branchId: number; studyYearId: number; semesterId: number }) {
  const slug = slugify(`${input.code}-${input.name}`);
  const rows = await getSupabaseSql()`INSERT INTO subjects (code,name,slug,branch_id,study_year_id,semester_id) SELECT ${input.code.toUpperCase()},${input.name},${slug},${input.branchId},${input.studyYearId},${input.semesterId} WHERE EXISTS (SELECT 1 FROM branches WHERE id=${input.branchId} AND is_active=true) AND EXISTS (SELECT 1 FROM study_years WHERE id=${input.studyYearId} AND is_active=true) AND EXISTS (SELECT 1 FROM semesters WHERE id=${input.semesterId} AND is_active=true) RETURNING id,code,name,slug`;
  if (!rows[0]) throw new Error("The selected subject taxonomy is not available.");
  await writeAuditLog(actorId, "taxonomy.subject_created", "subject", String(rows[0].id));
  return rows[0];
}

export async function createAnnouncement(actorId: number, input: { title: string; summary: string; body: string; isPublished: boolean }) {
  const rows = await getSupabaseSql()`INSERT INTO announcements (title,slug,summary,body,is_published,published_at,created_by) VALUES (${input.title},${`${slugify(input.title)}-${nanoid(6).toLowerCase()}`},${input.summary},${input.body},${input.isPublished},${input.isPublished ? new Date() : null},${actorId}) RETURNING id,title,slug,summary,body,is_published AS "isPublished",published_at AS "publishedAt",created_at AS "createdAt",updated_at AS "updatedAt"`;
  invalidatePublicHomeCache();
  await writeAuditLog(actorId, input.isPublished ? "announcement.created_published" : "announcement.created_draft", "announcement", String(rows[0].id));
  return rows[0];
}

type ManagedAnnouncement = { id: number; title: string; slug: string; summary: string; body: string | null; isPublished: boolean; publishedAt: Date | null; createdAt: Date; updatedAt: Date };
export async function listAnnouncementsForManagement() {
  return getSupabaseSql()<ManagedAnnouncement[]>`SELECT id,title,slug,summary,body,is_published AS "isPublished",published_at AS "publishedAt",created_at AS "createdAt",updated_at AS "updatedAt" FROM announcements ORDER BY is_published DESC,published_at DESC NULLS LAST,created_at DESC LIMIT 100`;
}

export async function updateAnnouncement(actorId: number, id: number, input: { title: string; summary: string; body: string; isPublished: boolean }) {
  const rows = await getSupabaseSql()`UPDATE announcements SET title=${input.title},summary=${input.summary},body=${input.body},is_published=${input.isPublished},published_at=CASE WHEN ${input.isPublished} THEN COALESCE(published_at,NOW()) ELSE NULL END,updated_at=NOW() WHERE id=${id} RETURNING id,title,slug,summary,body,is_published AS "isPublished",published_at AS "publishedAt",created_at AS "createdAt",updated_at AS "updatedAt"`;
  if (!rows[0]) throw new Error("Announcement not found.");
  invalidatePublicHomeCache();
  await writeAuditLog(actorId, "announcement.updated", "announcement", String(id), { isPublished: input.isPublished });
  return rows[0];
}

export async function removeAnnouncement(actorId: number, id: number) {
  const rows = await getSupabaseSql()`DELETE FROM announcements WHERE id=${id} RETURNING id,title,is_published AS "isPublished"`;
  if (!rows[0]) throw new Error("Announcement not found.");
  invalidatePublicHomeCache();
  await writeAuditLog(actorId, "announcement.removed", "announcement", String(id), { title: rows[0].title, wasPublished: rows[0].isPublished });
  return rows[0];
}

export async function listReportsForManagement() {
  return getSupabaseSql()`SELECT rp.id,rp.reason,rp.details,rp.status,rp.created_at AS "createdAt",r.title AS "resourceTitle",u.email AS "reportedByEmail" FROM reports rp JOIN resources r ON r.id=rp.resource_id JOIN users u ON u.id=rp.reported_by WHERE rp.status IN ('open','reviewing') ORDER BY rp.created_at ASC LIMIT 100`;
}

export async function resolveReport(actorId: number, reportId: number, status: "resolved" | "dismissed") {
  const rows = await getSupabaseSql()`UPDATE reports SET status=${status},resolved_by=${actorId},resolved_at=NOW() WHERE id=${reportId} AND status IN ('open','reviewing') RETURNING id`;
  if (!rows[0]) throw new Error("The report is no longer available.");
  await writeAuditLog(actorId, `report.${status}`, "report", String(reportId));
  return rows[0];
}

export async function listManagedUsers() {
  return getSupabaseSql()`SELECT id,name,email,institution_role AS "institutionRole",profile_completed AS "profileCompleted",last_signed_in AS "lastSignedIn" FROM users ORDER BY last_signed_in DESC LIMIT 100`;
}

type TeamMemberRole = "local_admin" | "contributor";
type TeamMember = { id: number; name: string | null; email: string | null; institutionRole: TeamMemberRole; createdAt: Date; lastSignedIn: Date };

export async function listTeamMembers() {
  return getSupabaseSql()<TeamMember[]>`SELECT id,name,email,institution_role AS "institutionRole",created_at AS "createdAt",last_signed_in AS "lastSignedIn" FROM users WHERE login_method='local' AND institution_role IN ('local_admin','contributor') ORDER BY created_at DESC LIMIT 100`;
}

export async function createLocalTeamMember(actorId: number, input: { name: string; email: string; passwordHash: string; role: TeamMemberRole }) {
  const email = input.email.trim().toLowerCase();
  const existing = await getSupabaseSql()<Array<{ id: number }>>`SELECT id FROM users WHERE LOWER(email)=LOWER(${email}) LIMIT 1`;
  if (existing[0]) throw new Error("A user with this email already exists.");
  const role = "user";
  const rows = await getSupabaseSql()<TeamMember[]>`INSERT INTO users (open_id,name,email,login_method,password_hash,role,institution_role,last_signed_in,profile_completed)
    VALUES (${`local_${nanoid(36)}`},${input.name},${email},'local',${input.passwordHash},${role},${input.role},NOW(),true)
    RETURNING id,name,email,institution_role AS "institutionRole",created_at AS "createdAt",last_signed_in AS "lastSignedIn"`;
  const member = rows[0];
  if (!member) throw new Error("Team member could not be created.");
  await writeAuditLog(actorId, "team_member.created", "user", String(member.id), { role: input.role });
  return member;
}

export async function updateTeamMemberRole(actorId: number, userId: number, role: TeamMemberRole) {
  if (actorId === userId) throw new Error("You cannot change your own team role.");
  const appRole = "user";
  const rows = await getSupabaseSql()<TeamMember[]>`UPDATE users SET role=${appRole},institution_role=${role} WHERE id=${userId} AND login_method='local' AND institution_role IN ('local_admin','contributor') RETURNING id,name,email,institution_role AS "institutionRole",created_at AS "createdAt",last_signed_in AS "lastSignedIn"`;
  const member = rows[0];
  if (!member) throw new Error("Team member not found.");
  await writeAuditLog(actorId, "team_member.role_updated", "user", String(userId), { role });
  return member;
}

export async function updateInstitutionRole(actorId: number, userId: number, role: InstitutionRole) {
  if (actorId === userId) throw new Error("You cannot change your own institution role.");
  const rows = await getSupabaseSql()`UPDATE users SET institution_role=${role} WHERE id=${userId} RETURNING id,institution_role AS "institutionRole"`;
  if (!rows[0]) throw new Error("User not found.");
  await writeAuditLog(actorId, "user.institution_role_updated", "user", String(userId), { role });
  return rows[0];
}
