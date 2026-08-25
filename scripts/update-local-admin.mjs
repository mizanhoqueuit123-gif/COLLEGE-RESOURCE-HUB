import { localAuthForTest } from "../server/localAuth.ts";
import { getSupabaseSql } from "../server/supabase.ts";

const email = process.env.LOCAL_ADMIN_EMAIL;
const password = process.env.LOCAL_ADMIN_PASSWORD;
if (!email || !password) throw new Error("LOCAL_ADMIN_EMAIL and LOCAL_ADMIN_PASSWORD are required.");

const passwordHash = await localAuthForTest.hashPassword(password);
const sql = getSupabaseSql();
const rows = await sql`UPDATE users SET email=${email.toLowerCase()}, password_hash=${passwordHash}, login_method='local', role='admin', institution_role='super_admin', updated_at=NOW() WHERE open_id LIKE 'local_%' RETURNING id,email,institution_role AS "institutionRole"`;
if (!rows[0]) throw new Error("Local super-admin account not found.");
console.log(JSON.stringify({ updated: true, id: rows[0].id, email: rows[0].email, institutionRole: rows[0].institutionRole }));
