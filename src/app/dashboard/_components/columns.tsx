import { Star } from "lucide-react";
import { FileGlyph, fileTypeLabel } from "@/components/global/file-glyph";
import { fileDate, fileHref, type FileEntry } from "./file-entry";

export function FileName({ file }: { file: FileEntry }) {
  return (
    <div className="file-identity">
      <FileGlyph type={file.types} />
      <div className="file-title">
        {file.shouldDelete
          ? <strong>{file.name}</strong>
          : <a href={fileHref(file)} target="_blank" rel="noopener noreferrer" title={file.name}>{file.name}</a>}
        <small>{fileTypeLabel(file.types)}</small>
      </div>
      {file.isFavourited && <Star size={14} className="favorite-star" role="img" aria-label="Favorited" />}
    </div>
  );
}

export function FileDate({ time }: { time: number }) {
  return <time dateTime={new Date(time).toISOString()}>{fileDate.format(time)}</time>;
}
