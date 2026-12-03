"use client";

import { useRef, useState, type FormEvent } from "react";
import { useAuth } from "@clerk/nextjs";
import { CloudUpload, Plus } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { convexSiteUrl } from "@/lib/convex-site";
import {
  cleanFileName, getFormat, MAX_FILE_NAME_LENGTH, MAX_UPLOAD_BYTES, UPLOAD_ACCEPT,
} from "../../../../convex/filePolicy";

export default function UploadButton({ orgId }: { orgId: string }) {
  const { getToken } = useAuth();
  const { toast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File>();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  function select(next: File) {
    if (!getFormat(next.name) || !next.size || next.size > MAX_UPLOAD_BYTES) {
      setFile(undefined);
      setName("");
      setError("Choose a non-empty PDF, CSV, PNG, or JPEG up to 10 MB.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setFile(next);
    const extension = next.name.slice(next.name.lastIndexOf("."));
    const base = next.name.slice(0, -extension.length);
    setName(base.slice(0, MAX_FILE_NAME_LENGTH - extension.length) + extension);
    setError("");
  }

  function reset() {
    setFile(undefined);
    setName("");
    setError("");
    setDragging(false);
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const originalFormat = file && getFormat(file.name);
    if (!file || !originalFormat) {
      setError("Choose a supported file to upload.");
      return;
    }

    const typedName = cleanFileName(name);
    if (!typedName || typedName.startsWith(".")) {
      setError("Enter a file name.");
      return;
    }

    const originalExtension = file.name.slice(file.name.lastIndexOf("."));
    const typedFormat = getFormat(typedName);
    if (typedFormat && typedFormat.mime !== originalFormat.mime) {
      setError(`Use the ${originalExtension.toLowerCase()} extension for this file.`);
      return;
    }
    const uploadName = typedFormat ? typedName : typedName + originalExtension;
    if (uploadName.length > MAX_FILE_NAME_LENGTH) {
      setError(`Use ${MAX_FILE_NAME_LENGTH} characters or fewer, including the file extension.`);
      return;
    }

    setBusy(true);
    setError("");
    try {
      const token = await getToken({ template: "convex" });
      if (!token) throw new Error("Your session expired. Sign in and try again.");
      const response = await fetch(new URL("/files/upload", convexSiteUrl()), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/octet-stream",
          "X-Workspace-Id": orgId,
          "X-File-Name": encodeURIComponent(uploadName),
        },
        body: file,
      });
      const details = await response.json().catch(() => null);
      if (!response.ok || typeof details?.id !== "string" || !details.id) {
        throw new Error(details?.message || "The upload could not be confirmed. Try again.");
      }
      reset();
      setOpen(false);
      toast({ title: "File uploaded", description: uploadName });
    } catch (cause) {
      setError(cause instanceof Error && cause.message !== "Failed to fetch"
        ? cause.message : "The upload could not be completed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { setOpen(next); reset(); } }}>
      <DialogTrigger asChild>
        <button type="button" className="fs-button fs-primary"><Plus size={19} aria-hidden="true" /> Upload file</button>
      </DialogTrigger>
      <DialogContent className="fs-dialog">
        <DialogHeader>
          <DialogTitle>Upload a file</DialogTitle>
          <DialogDescription>PDF, CSV, PNG, or JPEG. Up to 10 MB per file.</DialogDescription>
        </DialogHeader>
        <form onSubmit={upload} className="upload-form">
          <input
            type="file"
            ref={fileInput}
            accept={UPLOAD_ACCEPT}
            hidden
            onChange={(event) => { const selected = event.target.files?.[0]; if (selected) select(selected); }}
          />
          <button type="button" className={`upload-drop ${dragging ? "dragging" : ""}`}
            disabled={busy}
            onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (busy) return;
              if (event.dataTransfer.files.length !== 1) {
                setError("Choose one file at a time.");
                return;
              }
              select(event.dataTransfer.files[0]);
            }}
            onClick={() => fileInput.current?.click()}>
            <CloudUpload size={26} aria-hidden="true" />
            <strong>{file ? "Choose a different file" : "Choose a file"}</strong>
            <span>{file?.name ?? "Or drag one here"}</span>
          </button>
          {file && (
            <label className="upload-name">
              File name
              <input name="name" value={name} disabled={busy} required maxLength={MAX_FILE_NAME_LENGTH}
                onChange={(event) => setName(event.target.value)} />
            </label>
          )}
          {error && <p className="danger-text" role="alert">{error}</p>}
          <button className="fs-button fs-primary" type="submit" disabled={!file || busy}>
            {busy ? "Uploading…" : "Upload file"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
