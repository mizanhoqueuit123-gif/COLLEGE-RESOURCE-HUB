import postgres from "postgres";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: postgres.Sql | null = null;
let adminClient: SupabaseClient | null = null;

export function getSupabaseSql() {
  if (!client) {
    const connectionString = process.env.SUPABASE_DB_URL;
    if (!connectionString) throw new Error("SUPABASE_DB_URL is not configured.");
    client = postgres(connectionString, { prepare: false, max: 12, idle_timeout: 10, connect_timeout: 10, max_lifetime: 60 * 10 });
  }
  return client;
}

export function getSupabaseAdmin() {
  if (!adminClient) {
    const url = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceRoleKey) throw new Error("Supabase server credentials are not configured.");
    adminClient = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
  }
  return adminClient;
}
