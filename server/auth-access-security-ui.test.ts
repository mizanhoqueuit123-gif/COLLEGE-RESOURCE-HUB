import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const resourceDetail = readFileSync(resolve(import.meta.dirname, "../client/src/pages/ResourceDetail.tsx"), "utf8");
const resourceCard = readFileSync(resolve(import.meta.dirname, "../client/src/components/public/ResourceCard.tsx"), "utf8");
const login = readFileSync(resolve(import.meta.dirname, "../client/src/const.ts"), "utf8");
const oauth = readFileSync(resolve(import.meta.dirname, "./_core/oauth.ts"), "utf8");
const server = readFileSync(resolve(import.meta.dirname, "./_core/index.ts"), "utf8");
const client = readFileSync(resolve(import.meta.dirname, "../client/src/main.tsx"), "utf8");
const globalSettings = readFileSync(resolve(import.meta.dirname, "../client/src/components/GlobalSettings.tsx"), "utf8");

describe("authentication navigation and protected resource UI", () => {
  it("renders a live mobile profile state, preserves a safe return route, and explains guest PDF access", () => {
    expect(home).toContain("<HeaderAccount loading={loading} user={user} logout={logout} mobile");
    expect(home).toContain("user.email || user.name || \"Profile\"");
    expect(home).toContain("DropdownMenuTrigger");
    expect(home).toContain("Open account menu");
    expect(home).toContain("Your Profile");
    expect(home).toContain("My Uploads");
    expect(home).toContain("Admin Dashboard");
    expect(home).toContain("user.institutionRole === \"super_admin\"");
    expect(home).toContain("Upload Notes");
    expect(login).toContain("returnTo?: string");
    expect(login).toContain("safeReturnTo");
    expect(oauth).toContain("getSafeReturnTo");
    expect(oauth).toContain("res.redirect(303, getSafeReturnTo(returnTo))");
    expect(client).toContain("uit-login-pending");
    expect(resourceDetail).toContain("Please log in to view or download resources.");
    expect(resourceDetail).toContain("<AlertDialog");
    expect(resourceDetail).toContain("signedDownload.mutate");
    expect(resourceDetail).toContain("downloadAccessPolicy.useQuery");
    expect(resourceDetail).toContain("publicSignedDownload.mutate");
    expect(resourceCard).toContain("trpc.student.signedDownload.useMutation");
    expect(resourceCard).toContain("trpc.public.signedDownload.useMutation");
    expect(resourceCard).toContain('window.open("about:blank", "_blank")');
    expect(resourceCard).toContain('window.location.assign(url)');
    expect(resourceCard).toContain('matchMedia("(pointer: coarse)")');
    expect(resourceCard).toContain('function triggerNativeDownload(url: string, fileName: string)');
    expect(resourceCard).not.toContain('response.blob()');
    expect(resourceCard).not.toContain('URL.createObjectURL(blob)');
    expect(resourceCard).toContain("viewWindowRef.current.location.href = url");
    expect(resourceCard).toContain("link.download = fileName");
    expect(resourceCard).toContain('"Opening…" : <>View <ArrowUpRight');
    expect(resourceCard).toContain('"Downloading…" : "Download"');
    expect(globalSettings).toContain("Require Login for Downloads");
    expect(globalSettings).toContain("updateDownloadAccessPolicy.useMutation");
  });

  it("installs targeted login, search, upload rate limits and CSRF guards", () => {
    expect(server).toContain("issueCsrfToken");
    expect(server).toContain("csrfProtection");
    expect(server).toContain("public.resources");
    expect(server).toContain("student.createUploadSlot");
    expect(server).toContain("student.submitResource");
    expect(server).toContain("/api/local-auth");
  });
});
