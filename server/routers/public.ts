import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getAcademicTaxonomy, getPublicHomeData, getPublicResourceBySlug, getPublicResourceDownload, getPublicResourceView, getRequireLoginForDownloads, listPublicResources, recordResourceEvent, toggleBookmark, toggleHelpfulVote } from "../db";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";

const filters = z.object({
  query: z.string().trim().max(80).optional(),
  branchSlug: z.string().trim().max(180).optional(),
  studyYearId: z.number().int().positive().optional(),
  semesterId: z.number().int().positive().optional(),
  subjectName: z.string().trim().min(1).max(220).optional(),
  resourceTypeSlug: z.string().trim().max(120).optional(),
  importantOnly: z.boolean().optional(),
  order: z.enum(["recent", "popular"]).optional(),
  page: z.number().int().positive().max(10000).default(1),
  pageSize: z.number().int().positive().max(24).default(12),
});

export const publicRouter = router({
  home: publicProcedure.query(() => getPublicHomeData()),
  taxonomy: publicProcedure.query(() => getAcademicTaxonomy()),
  resources: publicProcedure.input(filters).query(async ({ input, ctx }) => {
    const { page, pageSize, ...rest } = input;
    const includeSignedUrls = Boolean(ctx.user) || !(await getRequireLoginForDownloads());
    const items = await listPublicResources({ ...rest, limit: pageSize, offset: (page - 1) * pageSize }, ctx.user?.id, includeSignedUrls);
    return { items, page, pageSize, hasMore: items.length === pageSize };
  }),
  resource: publicProcedure.input(z.object({ slug: z.string().trim().min(1).max(260) })).query(async ({ input, ctx }) => {
    const resource = await getPublicResourceBySlug(input.slug, ctx.user?.id);
    if (!resource) throw new TRPCError({ code: "NOT_FOUND", message: "Approved resource not found." });
    return resource;
  }),
  downloadAccessPolicy: publicProcedure.query(async () => ({ requireLogin: await getRequireLoginForDownloads() })),
  signedDownload: publicProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(async ({ input }) => {
    try {
      return await getPublicResourceDownload(input.resourceId);
    } catch (error) {
      throw new TRPCError({ code: "FORBIDDEN", message: error instanceof Error ? error.message : "Public download is unavailable." });
    }
  }),
  signedView: publicProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(async ({ input }) => {
    try {
      return await getPublicResourceView(input.resourceId);
    } catch (error) {
      throw new TRPCError({ code: "FORBIDDEN", message: error instanceof Error ? error.message : "Public viewing is unavailable." });
    }
  }),
  recordView: publicProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
    const recorded = await recordResourceEvent(input.resourceId, "view", ctx.user?.id);
    if (!recorded) throw new TRPCError({ code: "NOT_FOUND", message: "Approved resource not found." });
    return { success: true };
  }),
  recordDownload: protectedProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
    const recorded = await recordResourceEvent(input.resourceId, "download", ctx.user.id);
    if (!recorded) throw new TRPCError({ code: "NOT_FOUND", message: "Approved resource not found." });
    return { success: true };
  }),
  toggleBookmark: protectedProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(({ input, ctx }) => toggleBookmark(ctx.user.id, input.resourceId)),
  toggleHelpful: protectedProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(({ input, ctx }) => toggleHelpfulVote(ctx.user.id, input.resourceId)),
});
