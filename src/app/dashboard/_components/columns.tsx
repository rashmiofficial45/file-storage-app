import { Star } from "lucide-react";
import { FileGlyph, fileTypeLabel } from "@/components/global/file-glyph";
import { fileDate, fileHref, type FileEntry } from "./file-entry";

export function FileName({ file, showFormatBadge = false }: { file: FileEntry; showFormatBadge?: boolean }) {
  const typeLabel = fileTypeLabel(file.types);
  const imageExtension = file.types === "image" ? file.name.trim().match(/\.([a-z][a-z0-9]{1,4})$/i)?.[1] : undefined;
  const format = imageExtension?.toUpperCase() ?? typeLabel;
  return (
    <div className="file-identity">
      {showFormatBadge && <FileGlyph type={file.types} format={format} />}
      <div className="file-title">
        {file.shouldDelete
          ? <strong>{file.name}</strong>
          : <a href={fileHref(file)} target="_blank" rel="noopener noreferrer" title={file.name}>{file.name}</a>}
        {!showFormatBadge && <small>{typeLabel}</small>}
      </div>
      {file.isFavourited && <Star size={14} className="favorite-star" role="img" aria-label="Favorited" />}
    </div>
  );
}

export function FileDate({ time }: { time: number }) {
  return <time dateTime={new Date(time).toISOString()}>{fileDate.format(time)}</time>;
}
