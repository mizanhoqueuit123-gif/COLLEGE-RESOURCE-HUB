import postgres from "postgres";

const connectionString = process.env.SUPABASE_DB_URL;
if (!connectionString) throw new Error("SUPABASE_DB_URL is required.");

const sql = postgres(connectionString, { prepare: false, max: 1 });
try {
  const rows = await sql`SELECT id FROM resources WHERE title='Dashboard submission feedback verification' AND file_key LIKE 'external:%'`;
  for (const row of rows) {
    await sql`DELETE FROM resource_events WHERE resource_id=${row.id}`;
    await sql`DELETE FROM bookmarks WHERE resource_id=${row.id}`;
    await sql`DELETE FROM reports WHERE resource_id=${row.id}`;
    await sql`DELETE FROM audit_logs WHERE entity_type='resource' AND entity_id=${String(row.id)}`;
    await sql`DELETE FROM resources WHERE id=${row.id}`;
  }
  console.log(`Removed ${rows.length} temporary dashboard verification resource(s).`);
} finally {
  await sql.end({ timeout: 5 });
}
