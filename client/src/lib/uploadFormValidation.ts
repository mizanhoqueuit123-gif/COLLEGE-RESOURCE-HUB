export type UploadFormReadiness = {
  title: string;
  academicYear: string;
  branchId: string;
  yearId: string;
  semesterId: string;
  subjectName: string;
  typeId: string;
  hasFile: boolean;
  hasExternalLink: boolean;
};

export function getUploadFormValidationError(input: UploadFormReadiness) {
  if (input.title.trim().length < 4) return "Enter a resource title with at least 4 characters.";
  if (!input.branchId) return "Choose the branch for this resource.";
  if (!input.yearId) return "Choose the study year for this resource.";
  if (!input.semesterId) return "Choose the semester for this resource.";
  if (input.subjectName.trim().length < 2) return "Enter the subject name. It is saved as typed; no subject ID is required.";
  if (!input.typeId) return "Choose the resource type.";
  if (!/^\d{4}(?:-\d{2,4})?$/.test(input.academicYear)) return "Enter the academic year in the format 2025-26.";
  if (!input.hasFile && !input.hasExternalLink) return "Attach a PDF/ZIP file or provide a Google Drive / OneDrive link.";
  return null;
}
