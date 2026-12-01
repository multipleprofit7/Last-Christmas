export const BRAND_NAME = "LAST CHRISTMAS";
export const BRAND_TAGLINE = "Your academic work. One place. Always accessible.";

export const ALLOWED_PROGRAMMING_EXTENSIONS = [
  "c",
  "cpp",
  "py",
  "java",
  "js",
  "html",
  "css",
  "sql",
  "asm",
  "ipynb",
] as const;

export const ALLOWED_DOCUMENT_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "txt",
] as const;

export const ALLOWED_OTHER_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "zip",
  "rar",
] as const;

export const ALL_ALLOWED_EXTENSIONS = [
  ...ALLOWED_PROGRAMMING_EXTENSIONS,
  ...ALLOWED_DOCUMENT_EXTENSIONS,
  ...ALLOWED_OTHER_EXTENSIONS,
] as const;

export type AllowedExtension = (typeof ALL_ALLOWED_EXTENSIONS)[number];

export const ACADEMIC_CATEGORIES = [
  {
    id: "PRACTICAL_LABS",
    label: "Practical Labs",
    shortLabel: "Practical Labs",
    code: "A",
    route: "/dashboard/practical-labs",
    description: "Lab experiments, practical codes, and evaluation sheets",
    color: "#A78BFA",
  },
  {
    id: "ASSIGNMENTS",
    label: "Assignments",
    shortLabel: "Assignments",
    code: "B",
    route: "/dashboard/assignments",
    description: "Coursework submissions, problem sets, and graded reports",
    color: "#8B5CF6",
  },
  {
    id: "PROGRAMMING_CODES",
    label: "Programming Codes",
    shortLabel: "Codes",
    code: "C",
    route: "/dashboard/programming-codes",
    description: "Source files, algorithms, notebooks, and scripts",
    color: "#38BDF8",
  },
  {
    id: "NOTES",
    label: "Notes & Documents",
    shortLabel: "Notes",
    code: "D",
    route: "/dashboard/notes",
    description: "Lecture notes, study guides, PDFs, and references",
    color: "#22C55E",
  },
  {
    id: "PROJECTS",
    label: "Projects",
    shortLabel: "Projects",
    code: "E",
    route: "/dashboard/projects",
    description: "Capstone builds, mini-projects, and source archives",
    color: "#F59E0B",
  },
  {
    id: "PRESENTATIONS",
    label: "Presentations",
    shortLabel: "Presentations",
    code: "F",
    route: "/dashboard/notes?category=PRESENTATIONS",
    description: "Seminar decks, project slides, and viva presentations",
    color: "#EC4899",
  },
  {
    id: "OTHER_RESOURCES",
    label: "Other Resources",
    shortLabel: "Other",
    code: "G",
    route: "/dashboard/files?category=OTHER_RESOURCES",
    description: "Diagrams, screenshots, datasets, and miscellaneous archives",
    color: "#9695A8",
  },
] as const;

export type AcademicCategoryId = (typeof ACADEMIC_CATEGORIES)[number]["id"];

export const EXTENSION_TO_LANGUAGE: Record<string, string> = {
  c: "C",
  cpp: "C++",
  py: "Python",
  java: "Java",
  js: "JavaScript",
  html: "HTML",
  css: "CSS",
  sql: "SQL",
  asm: "Assembly",
  ipynb: "Jupyter Notebook",
};

export const PROGRAMMING_LANGUAGES = [
  "Python",
  "C",
  "C++",
  "Java",
  "JavaScript",
  "HTML",
  "CSS",
  "SQL",
  "Assembly",
  "Jupyter Notebook",
  "Other",
] as const;

export const SEMESTERS = [
  "Semester 1",
  "Semester 2",
  "Semester 3",
  "Semester 4",
  "Semester 5",
  "Semester 6",
  "Semester 7",
  "Semester 8",
] as const;

export const ACADEMIC_YEARS = [
  "First Year",
  "Second Year",
  "Third Year",
  "Fourth Year",
  "2024-2025",
  "2025-2026",
  "2026-2027",
] as const;

export function getDefaultStorageQuotaBytes(): number {
  const val = Number(process.env.DEFAULT_STORAGE_QUOTA_BYTES);
  return Number.isFinite(val) && val > 0 ? val : 512 * 1024 * 1024;
}

export function getMaxUploadSizeBytes(): number {
  const val = Number(process.env.MAX_UPLOAD_FILE_SIZE_BYTES);
  return Number.isFinite(val) && val > 0 ? val : 50 * 1024 * 1024;
}

export function suggestCategoryFromExtension(ext: string): AcademicCategoryId {
  const lower = ext.toLowerCase();
  if ((ALLOWED_PROGRAMMING_EXTENSIONS as readonly string[]).includes(lower)) {
    return "PROGRAMMING_CODES";
  }
  if (lower === "ppt" || lower === "pptx") {
    return "PRESENTATIONS";
  }
  if (["pdf", "doc", "docx", "txt"].includes(lower)) {
    return "NOTES";
  }
  if (["zip", "rar"].includes(lower)) {
    return "PROJECTS";
  }
  return "OTHER_RESOURCES";
}
