import { FileSpreadsheet, FileText, Image as ImageIcon } from "lucide-react";

const glyphs = {
  pdf: { Icon: FileText, label: "PDF", artwork: "/pdf-icon.svg" },
  csv: { Icon: FileSpreadsheet, label: "CSV", artwork: "/CSV.svg" },
  image: { Icon: ImageIcon, label: "Image", artwork: "/file-image.svg" },
};

export type FileKind = keyof typeof glyphs;

export function fileTypeLabel(type: FileKind) {
  return glyphs[type].label;
}

export function FileGlyph({ type, format }: { type: FileKind; format?: string }) {
  const { Icon, artwork } = glyphs[type];
  return (
    <span className={`file-glyph glyph-${type}${format ? " file-glyph-format" : ""}`}
      role={format ? "img" : undefined} aria-label={format ? `${format} file` : undefined}
      title={format ? `${format} file` : undefined} aria-hidden={format ? undefined : true}>
      {format
        ? <span className="file-glyph-artwork" style={{ maskImage: `url("${artwork}")` }} aria-hidden="true" />
        : <Icon size={19} aria-hidden="true" />}
    </span>
  );
}
