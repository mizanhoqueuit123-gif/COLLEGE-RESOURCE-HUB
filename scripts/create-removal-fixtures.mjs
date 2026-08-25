import { randomUUID } from "node:crypto";
import { getSupabaseSql } from "../server/supabase.ts";

const sql = getSupabaseSql();
const token = randomUUID().slice(0, 12);
const [owner] = await sql`SELECT id FROM users ORDER BY id LIMIT 1`;
const [branch] = await sql`SELECT id FROM branches WHERE is_active=true ORDER BY display_order LIMIT 1`;
const [studyYear] = await sql`SELECT id FROM study_years WHERE is_active=true ORDER BY display_order LIMIT 1`;
const [semester] = await sql`SELECT id FROM semesters WHERE is_active=true ORDER BY display_order LIMIT 1`;
const [resourceType] = await sql`SELECT id FROM resource_types WHERE is_active=true ORDER BY display_order LIMIT 1`;

if (!owner || !branch || !studyYear || !semester || !resourceType) throw new Error("Required live taxonomy records are unavailable.");

const createFixture = async status => {
  const slug = `live-removal-${status}-${token}`;
  const [resource] = await sql`
    INSERT INTO resources (title,slug,subject_id,subject_name,branch_id,study_year_id,semester_id,resource_type_id,academic_year,file_key,file_name,file_size,mime_type,status,visibility,uploaded_by)
    VALUES (${`Live removal verification ${status} ${token}`},${slug},${null},${`Live Removal Subject ${token}`},${branch.id},${studyYear.id},${semester.id},${resourceType.id},'2025-26','external:https://drive.google.com/file/d/live-removal-verification/view','External live removal verification resource',0,'text/uri-list',${status},${status === "approved" ? "public" : "private"},${owner.id})
    RETURNING id,title,slug,status
  `;
  return resource;
};

const pending = await createFixture("pending");
const approved = await createFixture("approved");
console.log(JSON.stringify({ token, pending, approved }));
