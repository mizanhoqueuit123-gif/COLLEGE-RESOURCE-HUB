import postgres from "postgres";

const connectionString = process.env.SUPABASE_DB_URL;
if (!connectionString) throw new Error("SUPABASE_DB_URL is required for the team role migration.");

const sql = postgres(connectionString, { prepare: false, max: 1, idle_timeout: 5, connect_timeout: 10 });

try {
  await sql.unsafe("ALTER TYPE institution_role ADD VALUE IF NOT EXISTS 'local_admin' BEFORE 'super_admin'");
  await sql.unsafe("ALTER TYPE institution_role ADD VALUE IF NOT EXISTS 'contributor' BEFORE 'super_admin'");
  const roles = await sql`SELECT unnest(enum_range(NULL::institution_role))::text AS role`;
  const expected = ["student", "moderator", "local_admin", "contributor", "super_admin"];
  if (!expected.every(role => roles.some(row => row.role === role))) throw new Error("Team roles were not present after migration.");
  console.log("Verified institution roles:", roles.map(row => row.role).join(", "));
} finally {
  await sql.end({ timeout: 5 });
}
