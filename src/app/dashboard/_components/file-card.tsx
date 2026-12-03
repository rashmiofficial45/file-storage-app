import { FileDate, FileName } from "./columns";
import FileCardAction from "./file-action";
import { FileGlyph } from "@/components/global/file-glyph";
import { fileHref, fileSize, type FileEntry } from "./file-entry";

export default function FileCard({ file }: { file: FileEntry }) {
  return (
    <article className="library-card">
      <div className={`library-card-art art-${file.types}`}>
        {file.types === "image" && !file.shouldDelete
          ? <ImageThumbnail file={file} />
          : <FileGlyph type={file.types} />}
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

function ImageThumbnail({ file }: { file: FileEntry }) {
  // An authenticated same-origin response can be used directly by the browser cache policy.
  const preview = fileHref(file);
  return (
    <span className="file-thumbnail" style={{ backgroundImage: `url("${preview}")` }} aria-hidden="true">
      <FileGlyph type="image" />
    </span>
  );
}
