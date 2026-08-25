import { describe, expect, it } from "vitest";
import { getUploadFormValidationError } from "../client/src/lib/uploadFormValidation";

const readyInput = { title: "Control systems notes", academicYear: "2025-26", branchId: "5", yearId: "3", semesterId: "5", subjectName: "Control Systems", typeId: "7", hasFile: true, hasExternalLink: false };

describe("upload form feedback validation", () => {
  it("accepts a raw typed subject without a subject relation id", () => {
    expect(getUploadFormValidationError(readyInput)).toBeNull();
  });

  it("gives an actionable message when the typed subject or upload source is missing", () => {
    expect(getUploadFormValidationError({ ...readyInput, subjectName: "" })).toContain("subject name");
    expect(getUploadFormValidationError({ ...readyInput, hasFile: false, hasExternalLink: false })).toContain("PDF/ZIP");
  });
});
