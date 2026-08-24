import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getAdminDashboard, listPendingResources, publishAnnouncement, reviewResource, updateFooterDisclaimer } from "../db";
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
  reviewResource: protectedProcedure.input(resourceReviewInput).mutation(async ({ input, ctx }) => {
    assertCapability(ctx.user.institutionRole, "resourceReview");
    if (input.status === "rejected" && !input.rejectionReason) throw new TRPCError({ code: "BAD_REQUEST", message: "A rejection reason is required." });
    await reviewResource(ctx.user.id, input.resourceId, input.status, input.rejectionReason);
    return { success: true };
  }),
  publishAnnouncement: protectedProcedure.input(z.object({ id: z.number().int().positive(), isPublished: z.boolean() })).mutation(async ({ input, ctx }) => {
    assertCapability(ctx.user.institutionRole, "announcementManage");
    await publishAnnouncement(ctx.user.id, input.id, input.isPublished);
    return { success: true };
  }),
  updateFooterDisclaimer: protectedProcedure.input(z.object({ value: z.string().trim().min(30).max(1000) })).mutation(async ({ input, ctx }) => {
    assertCapability(ctx.user.institutionRole, "settingsManage");
    await updateFooterDisclaimer(ctx.user.id, input.value);
    return { success: true };
  }),
  storageStatus: protectedProcedure.query(async ({ ctx }) => {
    assertCapability(ctx.user.institutionRole, "settingsManage");
    const { data, error } = await getSupabaseAdmin().storage.listBuckets();
    if (error) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Document storage is unavailable." });
    return { reachable: true, buckets: data.map(bucket => ({ id: bucket.id, name: bucket.name, isPublic: bucket.public })) };
  }),
});
