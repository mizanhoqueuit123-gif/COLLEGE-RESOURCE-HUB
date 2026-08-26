import { describe, expect, it } from "vitest";
import { getSupabaseSql } from "./supabase";
import { getSupabaseAdmin } from "./supabase";
import { getPublicHomeData } from "./db";

describe("Supabase server credentials", () => {
  it("authenticates against the configured REST endpoint without exposing the service key", async () => {
    const baseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    expect(baseUrl).toMatch(/^https:\/\/[a-z0-9-]+\.supabase\.co$/i);
    expect(serviceRoleKey).toBeTruthy();

    const response = await fetch(`${baseUrl}/rest/v1/`, {
      headers: {
        apikey: serviceRoleKey!,
        Authorization: `Bearer ${serviceRoleKey!}`,
      },
    });

    expect(response.ok).toBe(true);
  });

  it("connects to the configured PostgreSQL pooler endpoint", async () => {
    const connectionString = process.env.SUPABASE_DB_URL;
    expect(connectionString).toMatch(/^postgres(?:ql)?:\/\//i);

    const rows = await getSupabaseSql()`SELECT 1 AS reachable`;
    expect(Number(rows[0]?.reachable)).toBe(1);
  });

  it("contains the migrated public academic schema and serves the seeded B.Tech taxonomy", async () => {
    const tables = await getSupabaseSql()<Array<{ table_name: string }>>`SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('users','branches','study_years','semesters','subjects','resource_types','tags','resources','resource_tags','permissions','user_permissions','bookmarks','resource_helpful_votes','material_requests','reports','announcements','resource_events','audit_logs','settings') ORDER BY table_name`;
    expect(tables).toHaveLength(19);
    const home = await getPublicHomeData();
    expect(home.stats).toMatchObject({ branches: 6, semesters: 8 });
    expect(home.stats.resources).toBeGreaterThanOrEqual(0);
    expect(home.recent.length).toBeLessThanOrEqual(4);
    expect(home.stats.subjects).toBeGreaterThanOrEqual(252);
    const aeieSemesterFive = await getSupabaseSql()<Array<{ name: string }>>`
      SELECT s.name
      FROM subjects s
      JOIN branches b ON b.id = s.branch_id
      JOIN semesters sem ON sem.id = s.semester_id
      WHERE b.code = 'AEIE' AND sem.semester_number = 5
    `;
    expect(aeieSemesterFive.map(subject => subject.name)).toEqual(expect.arrayContaining([
      "Control Systems", "Microprocessors and Microcontrollers", "Industrial Instrumentation",
    ]));
  });

  it("initializes the server-only Supabase storage client without exposing credentials", async () => {
    const { data, error } = await getSupabaseAdmin().storage.listBuckets();
    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
  });

  it("matches the reviewed PostgreSQL migration's enums, keys, relationships, and named indexes", async () => {
    const sql = getSupabaseSql();
    const [enums, primaryKeys, foreignKeys, indexes, resourceSubjectColumns] = await Promise.all([
      sql<Array<{ typname: string }>>`SELECT typname FROM pg_type WHERE typname IN ('institution_role','report_status','resource_event_type','resource_status','resource_visibility','user_role')`,
      sql<Array<{ table_name: string }>>`SELECT tc.table_name FROM information_schema.table_constraints tc WHERE tc.table_schema='public' AND tc.constraint_type='PRIMARY KEY' AND tc.table_name IN ('users','branches','study_years','semesters','subjects','resource_types','tags','resources','resource_tags','permissions','user_permissions','bookmarks','resource_helpful_votes','material_requests','reports','announcements','resource_events','audit_logs','settings')`,
      sql<Array<{ constraint_name: string }>>`SELECT constraint_name FROM information_schema.table_constraints WHERE table_schema='public' AND constraint_type='FOREIGN KEY'`,
      sql<Array<{ indexname: string }>>`SELECT indexname FROM pg_indexes WHERE schemaname='public'`,
      sql<Array<{ column_name: string; is_nullable: string }>>`SELECT column_name, is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='resources' AND column_name IN ('subject_id','subject_name')`,
    ]);
    const expectedIndexes = [
      'announcements_slug_uq','announcements_public_idx','audit_logs_actor_idx','audit_logs_entity_idx','audit_logs_time_idx','bookmarks_user_resource_uq','bookmarks_user_idx','branches_code_uq','branches_slug_uq','material_requests_requester_idx','material_requests_status_idx','permissions_key_uq','reports_status_idx','reports_resource_idx','resource_events_resource_idx','resource_events_time_idx','resource_helpful_votes_user_resource_uq','resource_helpful_votes_resource_idx','resource_tags_tag_idx','resource_types_name_uq','resource_types_slug_uq','resources_slug_uq','resources_public_idx','resources_branch_idx','resources_subject_idx','resources_subject_name_idx','resources_year_semester_idx','resources_type_idx','resources_academic_year_idx','semesters_number_uq','study_years_number_uq','subjects_slug_uq','subjects_branch_code_uq','subjects_branch_semester_idx','tags_name_uq','tags_slug_uq','users_email_idx','users_institution_role_idx','users_branch_idx',
    ];
    const expectedForeignKeys = [
      'announcements_created_by_users_id_fk','audit_logs_actor_id_users_id_fk','bookmarks_user_id_users_id_fk','bookmarks_resource_id_resources_id_fk','material_requests_requested_by_users_id_fk','material_requests_branch_id_branches_id_fk','material_requests_study_year_id_study_years_id_fk','material_requests_semester_id_semesters_id_fk','resource_helpful_votes_user_id_users_id_fk','resource_helpful_votes_resource_id_resources_id_fk','reports_resource_id_resources_id_fk','reports_reported_by_users_id_fk','reports_resolved_by_users_id_fk','resource_events_resource_id_resources_id_fk','resource_events_user_id_users_id_fk','resource_tags_resource_id_resources_id_fk','resource_tags_tag_id_tags_id_fk','resources_subject_id_subjects_id_fk','resources_branch_id_branches_id_fk','resources_study_year_id_study_years_id_fk','resources_semester_id_semesters_id_fk','resources_resource_type_id_resource_types_id_fk','resources_uploaded_by_users_id_fk','resources_reviewed_by_users_id_fk','settings_updated_by_users_id_fk','subjects_branch_id_branches_id_fk','subjects_study_year_id_study_years_id_fk','subjects_semester_id_semesters_id_fk','user_permissions_user_id_users_id_fk','user_permissions_permission_id_permissions_id_fk','user_permissions_granted_by_users_id_fk',
    ];
    expect(enums.map(item => item.typname).sort()).toEqual(['institution_role','report_status','resource_event_type','resource_status','resource_visibility','user_role']);
    const institutionRoles = await sql<Array<{ role: string }>>`SELECT unnest(enum_range(NULL::institution_role))::text AS role`;
    expect(institutionRoles.map(item => item.role)).toEqual(['student','moderator','local_admin','contributor','super_admin']);
    expect(new Set(primaryKeys.map(item => item.table_name))).toHaveLength(19);
    expect(expectedForeignKeys.filter(name => !foreignKeys.some(item => item.constraint_name === name))).toEqual([]);
    expect(expectedIndexes.filter(name => !indexes.some(item => item.indexname === name))).toEqual([]);
    expect(Object.fromEntries(resourceSubjectColumns.map(column => [column.column_name, column.is_nullable]))).toEqual({ subject_id: 'YES', subject_name: 'NO' });
  }, 15_000);
});
