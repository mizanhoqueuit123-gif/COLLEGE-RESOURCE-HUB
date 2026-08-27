import postgres from "postgres";

if (!process.env.SUPABASE_DB_URL) throw new Error("SUPABASE_DB_URL is required for the workflow audit.");
const sql = postgres(process.env.SUPABASE_DB_URL, { ssl: "require", max: 1 });
try {
  const [testRecords, trigger] = await Promise.all([
    sql`SELECT COUNT(*)::int AS count FROM resources WHERE title LIKE 'Signed fidelity verification %'`,
    sql`SELECT tgname, pg_get_triggerdef(oid) AS definition FROM pg_trigger WHERE tgrelid='resources'::regclass AND tgname='resources_force_pending_on_insert' AND NOT tgisinternal`,
  ]);
  console.log(JSON.stringify({ signedFidelityRecords: Number(testRecords[0]?.count ?? 0), pendingInsertTrigger: trigger[0] ?? null }, null, 2));
} finally {
  await sql.end({ timeout: 5 });
}
