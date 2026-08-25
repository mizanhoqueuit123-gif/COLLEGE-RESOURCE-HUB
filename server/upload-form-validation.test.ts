import { describe, expect, it } from "vitest";
import { getUploadFormValidationError, getUploadTransportErrorMessage } from "../client/src/lib/uploadFormValidation";

const readyInput = { title: "Control systems notes", academicYear: "2025-26", branchId: "5", yearId: "3", semesterId: "5", subjectName: "Control Systems", typeId: "7", hasFile: true, hasExternalLink: false };

describe("upload form feedback validation", () => {
  it("accepts a raw typed subject without a subject relation id", () => {
    expect(getUploadFormValidationError(readyInput)).toBeNull();
  });

  it("gives an actionable message when the typed subject or upload source is missing", () => {
    expect(getUploadFormValidationError({ ...readyInput, subjectName: "" })).toContain("subject name");
    expect(getUploadFormValidationError({ ...readyInput, hasFile: false, hasExternalLink: false })).toContain("PDF/ZIP");
  });

  it("replaces malformed gateway HTML parse errors with a clear persistent-feedback message", () => {
    expect(getUploadTransportErrorMessage(new Error("Unexpected token '<', \"<html>\" is not valid JSON"))).toContain("invalid response");
    expect(getUploadTransportErrorMessage(new Error("Direct uploads must be PDF or ZIP files."))).toContain("PDF or ZIP");
  });
});
