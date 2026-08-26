import { createMaterialRequest, createResourceReport, getAcademicTaxonomy, getMyUploads, getOwnedResourcePreview, getSignedResourceDownload, getSignedResourceView, getStudentBookmarks, getStudentDashboard, submitResource, updateStudentProfile } from "../db";
import { protectedProcedure, router } from "../_core/trpc";
import { createPendingResourceUploadSlot } from "../resourceStorage";
import { z } from "zod";

const maxDirectUploadBytes = 5 * 1024 * 1024;
const fileMetadataInput = z.object({ fileName: z.string().trim().min(1).max(255), mimeType: z.string().trim().max(100), size: z.number().int().positive().max(maxDirectUploadBytes) });
const fileInput = fileMetadataInput.extend({ storageKey: z.string().trim().min(12).max(500) });
const resourceSubmissionInput = z.object({ title: z.string().trim().min(4).max(240), description: z.string().trim().max(5000).optional(), branchId: z.number().int().positive(), studyYearId: z.number().int().positive(), semesterId: z.number().int().positive(), subjectName: z.string().trim().min(2).max(200), resourceTypeId: z.number().int().positive(), academicYear: z.string().trim().regex(/^\d{4}(?:-\d{2,4})?$/), file: fileInput.optional(), externalLink: z.string().trim().url().max(450).optional() }).superRefine((input, context) => {
  if (Boolean(input.file) === Boolean(input.externalLink)) context.addIssue({ code: "custom", message: "Provide either a direct PDF/ZIP upload or an external resource link." });
});

export const studentRouter = router({
  dashboard: protectedProcedure.query(({ ctx }) => getStudentDashboard(ctx.user.id)),
  myUploads: protectedProcedure.query(({ ctx }) => getMyUploads(ctx.user.id)),
  taxonomy: protectedProcedure.query(() => getAcademicTaxonomy()),
  updateProfile: protectedProcedure.input(z.object({ name: z.string().trim().min(2).max(160).optional(), rollNumber: z.string().trim().max(64).optional(), branchId: z.number().int().positive().optional(), studyYearId: z.number().int().positive().optional() })).mutation(({ ctx, input }) => updateStudentProfile(ctx.user.id, input)),
  bookmarks: protectedProcedure.query(({ ctx }) => getStudentBookmarks(ctx.user.id)),
  createUploadSlot: protectedProcedure.input(fileMetadataInput).mutation(({ ctx, input }) => createPendingResourceUploadSlot(ctx.user.id, input)),
  submitResource: protectedProcedure.input(resourceSubmissionInput).mutation(({ ctx, input }) => submitResource(ctx.user.id, input)),
  previewUpload: protectedProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(({ ctx, input }) => getOwnedResourcePreview(ctx.user.id, input.resourceId)),
  reportResource: protectedProcedure.input(z.object({ resourceId: z.number().int().positive(), reason: z.enum(["incorrect", "corrupted", "duplicate", "copyright", "other"]), details: z.string().trim().max(2000).optional() })).mutation(({ ctx, input }) => createResourceReport(ctx.user.id, input.resourceId, input.reason, input.details)),
  requestMaterial: protectedProcedure.input(z.object({ title: z.string().trim().min(4).max(220), subjectName: z.string().trim().min(2).max(200), branchId: z.number().int().positive().optional(), studyYearId: z.number().int().positive().optional(), semesterId: z.number().int().positive().optional(), details: z.string().trim().max(2000).optional() })).mutation(({ ctx, input }) => createMaterialRequest(ctx.user.id, input)),
  signedDownload: protectedProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(({ ctx, input }) => getSignedResourceDownload(ctx.user.id, input.resourceId)),
  signedView: protectedProcedure.input(z.object({ resourceId: z.number().int().positive() })).mutation(({ ctx, input }) => getSignedResourceView(ctx.user.id, input.resourceId)),
});
