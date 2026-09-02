import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const card = readFileSync(resolve(process.cwd(), "client/src/components/public/ResourceCard.tsx"), "utf8");

describe("resource engagement UI", () => {
  it("keeps bookmark and helpful actions on typed tRPC mutations with optimistic rollback", () => {
    expect(card).toContain("trpc.public.toggleBookmark.useMutation");
    expect(card).toContain("trpc.public.toggleHelpful.useMutation");
    expect(card).toContain("onMutate: async () =>");
    expect(card).toContain("Could not update this bookmark. Please try again.");
    expect(card).toContain("Could not update this helpful vote. Please try again.");
    expect(card).toContain("context.previous");
    expect(card).not.toMatch(/fetch\(|axios|JSON\.parse|responseType|Blob\(/);
  });

  it("preserves native signed PDF links", () => {
    expect(card).toContain('href={resource.signedUrl}');
    expect(card).toContain('target="_blank"');
    expect(card).toContain('download={resource.fileName || true}');
  });
});
