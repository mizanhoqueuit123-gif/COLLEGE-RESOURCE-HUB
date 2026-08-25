import postgres from "postgres";

const connectionString = process.env.SUPABASE_DB_URL;
if (!connectionString) throw new Error("SUPABASE_DB_URL is required.");
const sql = postgres(connectionString, { prepare: false, max: 1 });
const subjectName = "Dynamic Catalogue Subject Verification";
const title = "Dynamic catalogue subject filter verification";
try {
  const existing = await sql`SELECT id FROM resources WHERE title=${title} LIMIT 1`;
  if (!existing[0]) {
    const [owner] = await sql`SELECT id FROM users ORDER BY id LIMIT 1`;
    const [branch] = await sql`SELECT id FROM branches WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const [studyYear] = await sql`SELECT id FROM study_years WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const [semester] = await sql`SELECT id FROM semesters WHERE is_active=true ORDER BY display_order LIMIT 1`;
    const [resourceType] = await sql`SELECT id FROM resource_types WHERE is_active=true ORDER BY display_order LIMIT 1`;
    await sql`INSERT INTO resources (title,slug,subject_id,subject_name,branch_id,study_year_id,semester_id,resource_type_id,academic_year,file_key,file_name,file_size,mime_type,status,visibility,uploaded_by)
      VALUES (${title},'dynamic-catalogue-subject-filter-verification',${null},${subjectName},${branch.id},${studyYear.id},${semester.id},${resourceType.id},'2025-26','external:https://drive.google.com/file/d/dynamic-catalogue-filter-verification/view','External verification resource',0,'text/uri-list','approved','public',${owner.id})`;
  }
  console.log(subjectName);
} finally {
  await sql.end({ timeout: 5 });
}
