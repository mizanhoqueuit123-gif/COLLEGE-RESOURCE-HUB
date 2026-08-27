import { z } from "zod";
import { addIotActuator, createIotProject, getIotProjectDashboard, listIotProjects, setIotActuatorState } from "../iot";
import { protectedProcedure, router } from "../_core/trpc";

const projectInput = z.object({ name: z.string().trim().min(3).max(120), description: z.string().trim().max(2000).optional() });
export const iotRouter = router({
  projects: protectedProcedure.query(({ ctx }) => listIotProjects(ctx.user.id)),
  project: protectedProcedure.input(z.object({ projectId: z.number().int().positive() })).query(({ ctx, input }) => getIotProjectDashboard(ctx.user.id, input.projectId)),
  createProject: protectedProcedure.input(projectInput).mutation(({ ctx, input }) => createIotProject(ctx.user.id, input)),
  addActuator: protectedProcedure.input(z.object({ projectId: z.number().int().positive(), name: z.string().trim().min(2).max(100), actuatorKey: z.string().trim().min(2).max(64) })).mutation(({ ctx, input }) => addIotActuator(ctx.user.id, input.projectId, input)),
  setActuatorState: protectedProcedure.input(z.object({ actuatorId: z.number().int().positive(), desiredState: z.boolean() })).mutation(({ ctx, input }) => setIotActuatorState(ctx.user.id, input.actuatorId, input.desiredState)),
});
