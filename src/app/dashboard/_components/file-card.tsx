import { FileDate, FileName } from "./columns";
import FileCardAction from "./file-action";
import { FileGlyph } from "@/components/global/file-glyph";
import { fileHref, fileSize, type FileEntry } from "./file-entry";

export default function FileCard({ file }: { file: FileEntry }) {
  return (
    <article className="library-card">
      <div className={`library-card-art art-${file.types}`}>
        <div className="library-folder" aria-hidden="true">
          <span className="library-folder-sheet" />
          <span className="library-folder-sheet library-folder-preview">
            {file.types === "image" && !file.shouldDelete && (
              // The original is served through a session-protected download route.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fileHref(file)} alt="" loading="lazy" decoding="async" />
            )}
          </span>
          <span className="library-folder-front">
            <FileGlyph type={file.types} />
          </span>
        </div>
        <FileCardAction file={file} />
      </div>
      <div className="library-card-body">
        <FileName file={file} />
        <div className="library-card-meta">
          <FileDate time={file.deletedAt ?? file._creationTime} />
          <span>{fileSize(file.size)}</span>
        </div>
      </div>
    </article>
  );
}
