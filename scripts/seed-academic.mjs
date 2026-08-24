import postgres from "postgres";

const connectionString = process.env.SUPABASE_DB_URL;
if (!connectionString) throw new Error("SUPABASE_DB_URL is required to seed academic taxonomy.");

const sql = postgres(connectionString, { prepare: false, max: 1 });

const branches = [
  ["CSE", "Computer Science & Engineering", "cse"],
  ["EE", "Electrical Engineering", "ee"],
  ["IT", "Information Technology", "it"],
  ["ECE", "Electronics & Communication Engineering", "ece"],
  ["AEIE", "Applied Electronics & Instrumentation Engineering", "aeie"],
  ["CE", "Civil Engineering", "ce"],
];
const resourceTypes = [
  "Previous Year Question", "Mid Semester Question", "End Semester Question", "Class Test", "Important Question", "Suggestion", "Notes", "Unit Notes", "Lab Report", "Lab Manual", "Assignment", "Tutorial", "Project Report", "Viva Question", "Practical Question", "Syllabus", "Study Material", "Model Question", "Other",
];
const permissions = [
  ["resource.review", "Review resources"], ["taxonomy.manage", "Manage academic taxonomy"], ["user.manage", "Manage users and roles"], ["announcement.manage", "Manage announcements"], ["report.manage", "Resolve reports"], ["analytics.read", "View platform analytics"], ["settings.manage", "Manage platform settings"],
];

const slugify = value => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

try {
  for (const [index, [code, name, slug]] of branches.entries()) {
    await sql`INSERT INTO branches (code, name, slug, display_order) VALUES (${code}, ${name}, ${slug}, ${index + 1}) ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, slug=EXCLUDED.slug, display_order=EXCLUDED.display_order`;
  }
  for (let value = 1; value <= 4; value += 1) {
    await sql`INSERT INTO study_years (year_number, label, display_order) VALUES (${value}, ${`${value}${value === 1 ? "st" : value === 2 ? "nd" : value === 3 ? "rd" : "th"} Year`}, ${value}) ON CONFLICT (year_number) DO UPDATE SET label=EXCLUDED.label, display_order=EXCLUDED.display_order`;
  }
  for (let value = 1; value <= 8; value += 1) {
    await sql`INSERT INTO semesters (semester_number, label, display_order) VALUES (${value}, ${`${value}${value === 1 ? "st" : value === 2 ? "nd" : value === 3 ? "rd" : "th"} Semester`}, ${value}) ON CONFLICT (semester_number) DO UPDATE SET label=EXCLUDED.label, display_order=EXCLUDED.display_order`;
  }
  for (const [index, name] of resourceTypes.entries()) {
    await sql`INSERT INTO resource_types (name, slug, display_order) VALUES (${name}, ${slugify(name)}, ${index + 1}) ON CONFLICT (name) DO UPDATE SET slug=EXCLUDED.slug, display_order=EXCLUDED.display_order`;
  }
  for (const [key, name] of permissions) {
    await sql`INSERT INTO permissions (key, name) VALUES (${key}, ${name}) ON CONFLICT (key) DO UPDATE SET name=EXCLUDED.name`;
  }
  await sql`INSERT INTO settings (key, value) VALUES ('footer_disclaimer', 'This platform is an academic resource initiative and is not an official website of The University of Burdwan unless formally authorized.') ON CONFLICT (key) DO NOTHING`;
  console.log("Academic taxonomy seed completed without creating resources, activity records, announcements, or user-generated content.");
} finally {
  await sql.end({ timeout: 5 });
}
