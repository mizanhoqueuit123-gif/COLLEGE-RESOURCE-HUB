import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createAnnouncement, createBranch, createLocalTeamMember, createSubject, getAcademicTaxonomy, getAdminDashboard, getPendingResourcePreview, getRequireLoginForDownloads, listAnnouncementsForManagement, listApprovedResourcesForManagement, listManagedUsers, listPendingResources, listReportsForManagement, listTeamMembers, publishAnnouncement, removeAnnouncement, removeResource, resolveReport, reviewResource, updateAnnouncement, updateFooterDisclaimer, updateInstitutionRole, updateRequireLoginForDownloads, updateTeamMemberRole } from "../db";
import { hashLocalPassword } from "../localAuth";
import { assertCapability } from "../permissions";
import { protectedProcedure, router } from "../_core/trpc";
import { getSupabaseAdmin } from "../supabase";

const resourceReviewInput = z.object({ resourceId: z.number().int().positive(), status: z.enum(["approved", "rejected", "archived", "deleted"]), rejectionReason: z.string().trim().max(1000).optional() });

export const managementRouter = router({
  dashboard: protectedProcedure.query(({ ctx }) => {
    assertCapability(ctx.user.institutionRole, "analyticsRead");
    return getAdminDashboard();
  }),
  pendingResources: protectedProcedure.query(({ ctx }) => {
    assertCapability(ctx.user.institutionRole, "resourceReview");
    return listPendingResources();
  }),
  approvedResources: protectedProcedure.query(({ ctx }) => {
    assertCapability(ctx.user.institutionRole, "resourceRemoval");
    return listApprovedResourcesForManagement();
  }),
  previewPendingResource: protectedProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(({ ctx, input }) => {
    assertCapability(ctx.user.institutionRole, "resourceReview");
    return getPendingResourcePreview(input.resourceId);
  }),
  taxonomy: protectedProcedure.query(({ ctx }) => {
    assertCapability(ctx.user.institutionRole, "taxonomyManage");
    return getAcademicTaxonomy();
  }),
  createBranch: protectedProcedure.input(z.object({ code: z.string().trim().min(2).max(16).regex(/^[A-Za-z0-9& -]+$/), name: z.string().trim().min(3).max(160) })).mutation(({ ctx, input }) => {
    assertCapability(ctx.user.institutionRole, "taxonomyManage");
    return createBranch(ctx.user.id, input);
  }),
  createSubject: protectedProcedure.input(z.object({ code: z.string().trim().min(2).max(32), name: z.string().trim().min(3).max(180), branchId: z.number().int().positive(), studyYearId: z.number().int().positive(), semesterId: z.number().int().positive() })).mutation(({ ctx, input }) => {
    assertCapability(ctx.user.institutionRole, "taxonomyManage");
    return createSubject(ctx.user.id, input);
  }),
  reviewResource: protectedProcedure.input(resourceReviewInput).mutation(async ({ input, ctx }) => {
    assertCapability(ctx.user.institutionRole, "resourceReview");
    if (input.status === "rejected" && !input.rejectionReason) throw new TRPCError({ code: "BAD_REQUEST", message: "A rejection reason is required." });
    await reviewResource(ctx.user.id, input.resourceId, input.status, input.rejectionReason);
    return { success: true };
  }),
  removeResource: protectedProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
    assertCapability(ctx.user.institutionRole, "resourceRemoval");
    return removeResource(ctx.user.id, input.resourceId);
  }),
  publishAnnouncement: protectedProcedure.input(z.object({ id: z.number().int().positive(), isPublished: z.boolean() })).mutation(async ({ input, ctx }) => {
    assertCapability(ctx.user.institutionRole, "announcementManage");
    return publishAnnouncement(ctx.user.id, input.id, input.isPublished);
  }),
  announcements: protectedProcedure.query(({ ctx }) => {
    assertCapability(ctx.user.institutionRole, "announcementManage");
    return listAnnouncementsForManagement();
  }),
  createAnnouncement: protectedProcedure.input(z.object({ title: z.string().trim().min(4).max(220), summary: z.string().trim().min(8).max(600), body: z.string().trim().min(8).max(10000), isPublished: z.boolean() })).mutation(({ ctx, input }) => {
    assertCapability(ctx.user.institutionRole, "announcementManage");
    return createAnnouncement(ctx.user.id, input);
  }),
  updateAnnouncement: protectedProcedure.input(z.object({ id: z.number().int().positive(), title: z.string().trim().min(4).max(220), summary: z.string().trim().min(8).max(600), body: z.string().trim().min(8).max(10000), isPublished: z.boolean() })).mutation(({ ctx, input }) => {
    assertCapability(ctx.user.institutionRole, "announcementManage");
    return updateAnnouncement(ctx.user.id, input.id, input);
  }),
  removeAnnouncement: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ ctx, input }) => {
    assertCapability(ctx.user.institutionRole, "announcementManage");
    return removeAnnouncement(ctx.user.id, input.id);
  }),
  reports: protectedProcedure.query(({ ctx }) => { assertCapability(ctx.user.institutionRole, "reportManage"); return listReportsForManagement(); }),
  resolveReport: protectedProcedure.input(z.object({ reportId: z.number().int().positive(), status: z.enum(["resolved", "dismissed"]) })).mutation(({ ctx, input }) => { assertCapability(ctx.user.institutionRole, "reportManage"); return resolveReport(ctx.user.id, input.reportId, input.status); }),
  users: protectedProcedure.query(({ ctx }) => { assertCapability(ctx.user.institutionRole, "userManage"); return listManagedUsers(); }),
  teamMembers: protectedProcedure.query(({ ctx }) => { assertCapability(ctx.user.institutionRole, "userManage"); return listTeamMembers(); }),
  createTeamMember: protectedProcedure.input(z.object({ name: z.string().trim().min(2).max(160), email: z.string().trim().email().max(320).transform(value => value.toLowerCase()), password: z.string().min(14).max(160), role: z.enum(["local_admin", "contributor"]) })).mutation(async ({ ctx, input }) => {
    assertCapability(ctx.user.institutionRole, "userManage");
    return createLocalTeamMember(ctx.user.id, { ...input, passwordHash: await hashLocalPassword(input.password) });
  }),
  updateTeamMemberRole: protectedProcedure.input(z.object({ userId: z.number().int().positive(), role: z.enum(["local_admin", "contributor"]) })).mutation(({ ctx, input }) => { assertCapability(ctx.user.institutionRole, "userManage"); return updateTeamMemberRole(ctx.user.id, input.userId, input.role); }),
  updateInstitutionRole: protectedProcedure.input(z.object({ userId: z.number().int().positive(), role: z.enum(["student", "moderator", "local_admin", "contributor", "super_admin"]) })).mutation(({ ctx, input }) => { assertCapability(ctx.user.institutionRole, "userManage"); return updateInstitutionRole(ctx.user.id, input.userId, input.role); }),
  updateFooterDisclaimer: protectedProcedure.input(z.object({ value: z.string().trim().min(30).max(1000) })).mutation(async ({ input, ctx }) => {
    assertCapability(ctx.user.institutionRole, "settingsManage");
    await updateFooterDisclaimer(ctx.user.id, input.value);
    return { success: true };
  }),
  downloadAccessPolicy: protectedProcedure.query(({ ctx }) => {
    assertCapability(ctx.user.institutionRole, "settingsManage");
    return getRequireLoginForDownloads().then(requireLogin => ({ requireLogin }));
  }),
  updateDownloadAccessPolicy: protectedProcedure.input(z.object({ requireLogin: z.boolean() })).mutation(async ({ input, ctx }) => {
    assertCapability(ctx.user.institutionRole, "settingsManage");
    await updateRequireLoginForDownloads(ctx.user.id, input.requireLogin);
    return { success: true, requireLogin: input.requireLogin };
  }),
  storageStatus: protectedProcedure.query(async ({ ctx }) => {
    assertCapability(ctx.user.institutionRole, "settingsManage");
    const { data, error } = await getSupabaseAdmin().storage.listBuckets();
    if (error) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Document storage is unavailable." });
    return { reachable: true, buckets: data.map(bucket => ({ id: bucket.id, name: bucket.name, isPublic: bucket.public })) };
  }),
});
