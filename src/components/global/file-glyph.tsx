import { FileSpreadsheet, FileText, Image as ImageIcon } from "lucide-react";

const glyphs = {
  pdf: { Icon: FileText, label: "PDF" },
  csv: { Icon: FileSpreadsheet, label: "CSV" },
  image: { Icon: ImageIcon, label: "Image" },
};

export type FileKind = keyof typeof glyphs;

export function fileTypeLabel(type: FileKind) {
  return glyphs[type].label;
}

export function FileGlyph({ type }: { type: FileKind }) {
  const { Icon } = glyphs[type];
  return <span className={`file-glyph glyph-${type}`}><Icon size={19} aria-hidden="true" /></span>;
}
