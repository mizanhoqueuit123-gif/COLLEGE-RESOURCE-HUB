import { boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);
export const institutionRoleEnum = pgEnum("institution_role", ["student", "moderator", "local_admin", "contributor", "super_admin"]);
export const resourceStatusEnum = pgEnum("resource_status", ["pending", "approved", "rejected", "archived", "deleted"]);
export const resourceVisibilityEnum = pgEnum("resource_visibility", ["public", "restricted", "private"]);
export const resourceEventTypeEnum = pgEnum("resource_event_type", ["view", "download"]);
export const reportStatusEnum = pgEnum("report_status", ["open", "reviewing", "resolved", "dismissed"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull().$onUpdate(() => new Date());

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  openId: varchar("open_id", { length: 64 }).notNull().unique(),
  name: text("name"), email: varchar("email", { length: 320 }), loginMethod: varchar("login_method", { length: 64 }), passwordHash: varchar("password_hash", { length: 255 }),
  role: userRoleEnum("role").default("user").notNull(), institutionRole: institutionRoleEnum("institution_role").default("student").notNull(),
  branchId: integer("branch_id"), studyYearId: integer("study_year_id"), rollNumber: varchar("roll_number", { length: 64 }), profileCompleted: boolean("profile_completed").default(false).notNull(),
  createdAt: createdAt(), updatedAt: updatedAt(), lastSignedIn: timestamp("last_signed_in", { withTimezone: true }).defaultNow().notNull(),
}, table => [index("users_email_idx").on(table.email), index("users_institution_role_idx").on(table.institutionRole), index("users_branch_idx").on(table.branchId)]);

export const branches = pgTable("branches", {
  id: serial("id").primaryKey(), code: varchar("code", { length: 16 }).notNull(), name: varchar("name", { length: 160 }).notNull(), slug: varchar("slug", { length: 180 }).notNull(), description: text("description"),
  isActive: boolean("is_active").default(true).notNull(), displayOrder: integer("display_order").default(0).notNull(), createdAt: createdAt(), updatedAt: updatedAt(),
}, table => [uniqueIndex("branches_code_uq").on(table.code), uniqueIndex("branches_slug_uq").on(table.slug)]);

export const studyYears = pgTable("study_years", { id: serial("id").primaryKey(), yearNumber: integer("year_number").notNull(), label: varchar("label", { length: 32 }).notNull(), displayOrder: integer("display_order").default(0).notNull(), isActive: boolean("is_active").default(true).notNull() }, table => [uniqueIndex("study_years_number_uq").on(table.yearNumber)]);
export const semesters = pgTable("semesters", { id: serial("id").primaryKey(), semesterNumber: integer("semester_number").notNull(), label: varchar("label", { length: 32 }).notNull(), displayOrder: integer("display_order").default(0).notNull(), isActive: boolean("is_active").default(true).notNull() }, table => [uniqueIndex("semesters_number_uq").on(table.semesterNumber)]);

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(), branchId: integer("branch_id").notNull().references(() => branches.id, { onDelete: "cascade" }), studyYearId: integer("study_year_id").notNull().references(() => studyYears.id, { onDelete: "cascade" }), semesterId: integer("semester_id").notNull().references(() => semesters.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 64 }).notNull(), name: varchar("name", { length: 200 }).notNull(), slug: varchar("slug", { length: 220 }).notNull(), description: text("description"), isActive: boolean("is_active").default(true).notNull(), createdAt: createdAt(), updatedAt: updatedAt(),
}, table => [uniqueIndex("subjects_slug_uq").on(table.slug), uniqueIndex("subjects_branch_code_uq").on(table.branchId, table.code), index("subjects_branch_semester_idx").on(table.branchId, table.semesterId)]);

export const resourceTypes = pgTable("resource_types", { id: serial("id").primaryKey(), name: varchar("name", { length: 100 }).notNull(), slug: varchar("slug", { length: 120 }).notNull(), description: text("description"), displayOrder: integer("display_order").default(0).notNull(), isActive: boolean("is_active").default(true).notNull() }, table => [uniqueIndex("resource_types_name_uq").on(table.name), uniqueIndex("resource_types_slug_uq").on(table.slug)]);
export const tags = pgTable("tags", { id: serial("id").primaryKey(), name: varchar("name", { length: 72 }).notNull(), slug: varchar("slug", { length: 80 }).notNull(), createdAt: createdAt() }, table => [uniqueIndex("tags_name_uq").on(table.name), uniqueIndex("tags_slug_uq").on(table.slug)]);

export const resources = pgTable("resources", {
  id: serial("id").primaryKey(), title: varchar("title", { length: 240 }).notNull(), slug: varchar("slug", { length: 260 }).notNull(), description: text("description"),
  subjectId: integer("subject_id").references(() => subjects.id), subjectName: varchar("subject_name", { length: 200 }).notNull(), branchId: integer("branch_id").notNull().references(() => branches.id), studyYearId: integer("study_year_id").notNull().references(() => studyYears.id), semesterId: integer("semester_id").notNull().references(() => semesters.id), resourceTypeId: integer("resource_type_id").notNull().references(() => resourceTypes.id),
  academicYear: varchar("academic_year", { length: 16 }).notNull(), fileKey: varchar("file_key", { length: 500 }).notNull(), fileName: varchar("file_name", { length: 255 }).notNull(), fileSize: integer("file_size").notNull(), mimeType: varchar("mime_type", { length: 100 }).notNull(),
  status: resourceStatusEnum("status").default("pending").notNull(), visibility: resourceVisibilityEnum("visibility").default("private").notNull(), isImportant: boolean("is_important").default(false).notNull(), uploadedBy: integer("uploaded_by").notNull().references(() => users.id), reviewedBy: integer("reviewed_by").references(() => users.id), reviewedAt: timestamp("reviewed_at", { withTimezone: true }), rejectionReason: text("rejection_reason"),
  viewCount: integer("view_count").default(0).notNull(), downloadCount: integer("download_count").default(0).notNull(), createdAt: createdAt(), updatedAt: updatedAt(),
}, table => [uniqueIndex("resources_slug_uq").on(table.slug), index("resources_public_idx").on(table.status, table.visibility, table.createdAt), index("resources_branch_idx").on(table.branchId), index("resources_subject_idx").on(table.subjectId), index("resources_subject_name_idx").on(table.subjectName), index("resources_year_semester_idx").on(table.studyYearId, table.semesterId), index("resources_type_idx").on(table.resourceTypeId), index("resources_academic_year_idx").on(table.academicYear)]);

export const resourceTags = pgTable("resource_tags", { resourceId: integer("resource_id").notNull().references(() => resources.id, { onDelete: "cascade" }), tagId: integer("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }) }, table => [primaryKey({ columns: [table.resourceId, table.tagId], name: "resource_tags_pk" }), index("resource_tags_tag_idx").on(table.tagId)]);
export const permissions = pgTable("permissions", { id: serial("id").primaryKey(), key: varchar("key", { length: 100 }).notNull(), name: varchar("name", { length: 140 }).notNull(), description: text("description") }, table => [uniqueIndex("permissions_key_uq").on(table.key)]);
export const userPermissions = pgTable("user_permissions", { userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }), permissionId: integer("permission_id").notNull().references(() => permissions.id, { onDelete: "cascade" }), grantedBy: integer("granted_by").references(() => users.id), createdAt: createdAt() }, table => [primaryKey({ columns: [table.userId, table.permissionId], name: "user_permissions_pk" })]);
export const bookmarks = pgTable("bookmarks", { id: serial("id").primaryKey(), userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }), resourceId: integer("resource_id").notNull().references(() => resources.id, { onDelete: "cascade" }), createdAt: createdAt() }, table => [uniqueIndex("bookmarks_user_resource_uq").on(table.userId, table.resourceId), index("bookmarks_user_idx").on(table.userId)]);
export const resourceHelpfulVotes = pgTable("resource_helpful_votes", { id: serial("id").primaryKey(), userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }), resourceId: integer("resource_id").notNull().references(() => resources.id, { onDelete: "cascade" }), createdAt: createdAt() }, table => [uniqueIndex("resource_helpful_votes_user_resource_uq").on(table.userId, table.resourceId), index("resource_helpful_votes_resource_idx").on(table.resourceId)]);
export const reports = pgTable("reports", { id: serial("id").primaryKey(), resourceId: integer("resource_id").notNull().references(() => resources.id, { onDelete: "cascade" }), reportedBy: integer("reported_by").notNull().references(() => users.id, { onDelete: "cascade" }), reason: varchar("reason", { length: 48 }).notNull(), details: text("details"), status: reportStatusEnum("status").default("open").notNull(), resolvedBy: integer("resolved_by").references(() => users.id), resolutionNote: text("resolution_note"), resolvedAt: timestamp("resolved_at", { withTimezone: true }), createdAt: createdAt() }, table => [index("reports_status_idx").on(table.status), index("reports_resource_idx").on(table.resourceId)]);
export const announcements = pgTable("announcements", { id: serial("id").primaryKey(), title: varchar("title", { length: 220 }).notNull(), slug: varchar("slug", { length: 240 }).notNull(), summary: text("summary").notNull(), body: text("body"), isPublished: boolean("is_published").default(false).notNull(), publishedAt: timestamp("published_at", { withTimezone: true }), createdBy: integer("created_by").notNull().references(() => users.id), createdAt: createdAt(), updatedAt: updatedAt() }, table => [uniqueIndex("announcements_slug_uq").on(table.slug), index("announcements_public_idx").on(table.isPublished, table.publishedAt)]);
export const resourceEvents = pgTable("resource_events", { id: serial("id").primaryKey(), resourceId: integer("resource_id").notNull().references(() => resources.id, { onDelete: "cascade" }), userId: integer("user_id").references(() => users.id), eventType: resourceEventTypeEnum("event_type").notNull(), occurredAt: createdAt() }, table => [index("resource_events_resource_idx").on(table.resourceId, table.eventType), index("resource_events_time_idx").on(table.occurredAt)]);
export const auditLogs = pgTable("audit_logs", { id: serial("id").primaryKey(), actorId: integer("actor_id").references(() => users.id), action: varchar("action", { length: 120 }).notNull(), entityType: varchar("entity_type", { length: 80 }).notNull(), entityId: varchar("entity_id", { length: 80 }), detail: jsonb("detail"), createdAt: createdAt() }, table => [index("audit_logs_actor_idx").on(table.actorId), index("audit_logs_entity_idx").on(table.entityType, table.entityId), index("audit_logs_time_idx").on(table.createdAt)]);
export const settings = pgTable("settings", { key: varchar("key", { length: 120 }).primaryKey(), value: text("value").notNull(), updatedBy: integer("updated_by").references(() => users.id), updatedAt: updatedAt() });

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type InstitutionRole = "student" | "moderator" | "local_admin" | "contributor" | "super_admin";
