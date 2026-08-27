import postgres from "postgres";

if (!process.env.SUPABASE_DB_URL) throw new Error("SUPABASE_DB_URL is required for the test-record cleanup.");
const sql = postgres(process.env.SUPABASE_DB_URL, { ssl: "require", max: 1 });
try {
  const removed = await sql`DELETE FROM resources WHERE title LIKE 'Signed fidelity verification %' RETURNING id,title,file_key,status,visibility`;
  console.log(JSON.stringify({ removed }, null, 2));
} finally {
  await sql.end({ timeout: 5 });
}
