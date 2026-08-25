import { TRPCError } from "@trpc/server";
import type { InstitutionRole } from "../drizzle/schema";

export const capabilities = {
  resourceReview: ["moderator", "super_admin"],
  resourceRemoval: ["super_admin"],
  taxonomyManage: ["super_admin"],
  userManage: ["super_admin"],
  announcementManage: ["moderator", "super_admin"],
  reportManage: ["moderator", "super_admin"],
  analyticsRead: ["moderator", "super_admin"],
  settingsManage: ["super_admin"],
} as const satisfies Record<string, readonly InstitutionRole[]>;

export type Capability = keyof typeof capabilities;

export function hasCapability(role: InstitutionRole, capability: Capability) {
  return (capabilities[capability] as readonly InstitutionRole[]).includes(role);
}

export function assertCapability(role: InstitutionRole, capability: Capability) {
  if (!hasCapability(role, capability)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "You do not have permission for this action." });
  }
}
