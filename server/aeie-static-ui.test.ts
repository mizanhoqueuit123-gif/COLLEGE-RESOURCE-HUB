import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { aeieSemesters, aeieSubjectOptions } from "../client/src/lib/aeieCurriculum";

const app = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const home = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Home.tsx"), "utf8");
const dashboard = readFileSync(resolve(import.meta.dirname, "../client/src/pages/Dashboard.tsx"), "utf8");
const aeiePage = readFileSync(resolve(import.meta.dirname, "../client/src/pages/AeieHub.tsx"), "utf8");
const aeieHub = readFileSync(resolve(import.meta.dirname, "../client/src/components/AeieStudyHub.tsx"), "utf8");
const aeieCurriculum = readFileSync(resolve(import.meta.dirname, "../client/src/lib/aeieCurriculum.ts"), "utf8");
const shortcutGuide = readFileSync(resolve(import.meta.dirname, "../client/src/components/PwaShortcutGuide.tsx"), "utf8");
const subjectPicker = readFileSync(resolve(import.meta.dirname, "../client/src/components/AeieSubjectPicker.tsx"), "utf8");
const studentRouter = readFileSync(resolve(import.meta.dirname, "../server/routers/student.ts"), "utf8");
const auth = readFileSync(resolve(import.meta.dirname, "../client/src/_core/hooks/useAuth.ts"), "utf8");
const overlay = readFileSync(resolve(import.meta.dirname, "../client/src/components/WelcomeOverlay.tsx"), "utf8");

describe("AEIE static hub and upload subject experience", () => {
  it("maps all requested AEIE semesters with the principal core and elective subject areas", () => {
    expect(aeieSemesters.map(item => item.semester)).toEqual(["Semester 3", "Semester 4", "Semester 5", "Semester 6", "Semester 7", "Semester 8"]);
    const titles = aeieSubjectOptions.map(item => item.title);
    ["Electrical Measurements", "Sensors & Transducers", "Circuit Theory & Networks", "Analog Electronics & Circuits", "Data Structures & Algorithms", "Digital Electronics & Circuits", "Electronic Measurements & Measuring Instruments", "Industrial Instrumentation", "Object-Oriented Programming (OOP)", "Numerical Methods & Optimization", "Power & Industrial Electronics", "Control Systems", "Microprocessors & Microcontrollers", "Ultrasonic Instrumentation", "Data Structures", "Process Control", "Analytical Instrumentation", "Digital Signal Processing", "Telemetry & Remote Control", "Industrial Automation", "Computer Networks", "EMI / EMC", "Microcontroller-Based Embedded Systems", "IoT & Applications", "VLSI Technology", "Biomedical Instrumentation", "Agricultural Instrumentation", "Industrial Management"].forEach(title => expect(titles).toContain(title));
  });

  it("keeps the AEIE guide and installation helper as frontend-static components", () => {
    [aeieHub, shortcutGuide, aeiePage].forEach(source => {
      expect(source).not.toContain("trpc.");
      expect(source).not.toContain("useQuery");
      expect(source).not.toContain("useMutation");
      expect(source).not.toContain("fetch(");
    });
    expect(shortcutGuide).toContain("Add to Home screen");
    expect(shortcutGuide).toContain("Add to Home Screen");
    expect(aeieHub).toContain("Confirm the current paper codes");
    expect(aeieCurriculum).toContain("NPTEL Control & Instrumentation");
    expect(aeieCurriculum).toContain("Shodhganga research repository");
  });

  it("makes the public static hub discoverable without attaching it to protected workflows", () => {
    expect(app).toContain('path={"/aeie-hub"}');
    expect(home).toContain('href="/aeie-hub"');
    expect(aeiePage).toContain("<AeieStudyHub />");
    expect(aeiePage).not.toContain("useAuth");
    expect(aeiePage).not.toContain("DashboardLayout");
  });

  it("uses preloaded AEIE selections while retaining a raw-text custom subject route", () => {
    expect(dashboard).toContain("<AeieSubjectPicker");
    expect(dashboard).toContain("subjectName: subjectName.trim()");
    expect(subjectPicker).toContain("Other / Add Custom Subject");
    expect(subjectPicker).toContain("Enter a custom subject name");
    expect(subjectPicker).toContain("aeieSubjectOptions");
    expect(studentRouter).toContain("subjectName: z.string().trim().min(2).max(200)");
    expect(studentRouter).not.toContain("subjectId:");
  });

  it("retains the existing authentication and client-only welcome boundaries", () => {
    expect(auth).toContain("trpc.auth.me.useQuery");
    expect(auth).toContain("startLogin");
    expect(dashboard).toContain('storageKey="uit-dashboard-welcome-v2"');
    expect(overlay).toContain("sessionStorage.getItem(storageKey)");
    expect(overlay).not.toContain("trpc.");
    expect(overlay).not.toContain("fetch(");
  });
});
