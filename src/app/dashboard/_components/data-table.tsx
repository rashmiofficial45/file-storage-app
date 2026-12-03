import { FileDate, FileName } from "./columns";
import { fileSize, type FileEntry } from "./file-entry";
import FileCardAction from "./file-action";

export function DataTable({ files, trash }: { files: FileEntry[]; trash: boolean }) {
  return (
    <div className="file-table-wrap">
      <table className="file-table">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col" className="hide-small">{trash ? "Moved to Trash" : "Added"}</th>
            <th scope="col" className="hide-medium">Size</th>
            <th scope="col" className="hide-medium">Added by</th>
            <th scope="col"><span className="sr-only">File actions</span></th>
          </tr>
        </thead>
        <tbody>
          {files.map((file) => (
            <tr key={file._id}>
              <td><FileName file={file} showFormatBadge /></td>
              <td className="hide-small">{trash && !file.deletedAt ? "—" : <FileDate time={file.deletedAt ?? file._creationTime} />}</td>
              <td className="hide-medium">{fileSize(file.size)}</td>
              <td className="hide-medium">{file.author}</td>
              <td><FileCardAction file={file} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
