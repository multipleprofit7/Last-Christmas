import { FileExplorer } from "@/components/explorer/file-explorer";

export default function NotesAndDocumentsPage() {
  return (
    <FileExplorer
      title="Notes & Documents"
      subtitle="Lecture notes, study guides, PDFs, Office documents, and seminar presentations."
      category="NOTES_AND_DOCS"
    />
  );
}
