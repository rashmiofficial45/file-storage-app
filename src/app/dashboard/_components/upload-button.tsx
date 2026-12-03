"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@clerk/nextjs";
import { CloudUpload, Pencil, Plus } from "lucide-react";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { convexSiteUrl } from "@/lib/convex-site";
import {
  cleanFileName, getFormat, MAX_FILE_NAME_LENGTH, MAX_UPLOAD_BYTES, UPLOAD_ACCEPT,
} from "../../../../convex/filePolicy";

function getUploadName(file: File, name: string) {
  const typedName = cleanFileName(name);
  if (!typedName || typedName.startsWith(".")) throw new Error("Enter a file name.");

  const originalFormat = getFormat(file.name);
  const extension = file.name.slice(file.name.lastIndexOf("."));
  const typedFormat = getFormat(typedName);
  if (typedFormat && typedFormat.mime !== originalFormat?.mime) {
    throw new Error(`Use the ${extension.toLowerCase()} extension for this file.`);
  }

  const uploadName = typedFormat ? typedName : typedName + extension;
  if (uploadName.length > MAX_FILE_NAME_LENGTH) {
    throw new Error(`Use ${MAX_FILE_NAME_LENGTH} characters or fewer, including the file extension.`);
  }
  return uploadName;
}

function RenameFileDialog({ file, name, disabled, onSave }: {
  file: File;
  name: string;
  disabled: boolean;
  onSave: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      onSave(getUploadName(file, draft));
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enter a valid file name.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (next) { setDraft(name); setError(""); }
      setOpen(next);
    }}>
      <DialogTrigger asChild>
        <button type="button" className="fs-button fs-secondary shrink-0" disabled={disabled}>
          <Pencil size={15} aria-hidden="true" /> Rename file
        </button>
      </DialogTrigger>
      <DialogContent className="fs-dialog">
        <DialogHeader>
          <DialogTitle>Rename file</DialogTitle>
          <DialogDescription>Choose the name this file will have after upload.</DialogDescription>
        </DialogHeader>
        <form className="upload-form" onSubmit={save}>
          <label className="upload-name">
            File name
            <input value={draft} maxLength={MAX_FILE_NAME_LENGTH}
              aria-invalid={Boolean(error)} onChange={(event) => { setDraft(event.target.value); setError(""); }} />
          </label>
          {error && <p className="danger-text" role="alert">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild><button type="button" className="fs-button fs-secondary">Cancel</button></DialogClose>
            <button type="submit" className="fs-button fs-primary">Save name</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function UploadButton({ orgId }: { orgId: string }) {
  const formId = useId();
  const { getToken } = useAuth();
  const { toast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadId = useRef<string | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File>();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  function select(next: File) {
    uploadId.current = undefined;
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
    uploadId.current = undefined;
    setFile(undefined);
    setName("");
    setError("");
    setDragging(false);
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const uploadName = getUploadName(file, name);
      uploadId.current ??= crypto.randomUUID();
      const token = await getToken({ template: "convex" });
      if (!token) throw new Error("Your session expired. Sign in and try again.");
      const response = await fetch(new URL("/files/upload", convexSiteUrl()), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/octet-stream",
          "X-Workspace-Id": orgId,
          "X-File-Name": encodeURIComponent(uploadName),
          "X-Upload-Id": uploadId.current,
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
        <form id={formId} onSubmit={upload} className="upload-form">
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
            {!file && <span>Or drag one here</span>}
          </button>
          {error && <p className="danger-text" role="alert">{error}</p>}
        </form>
        {file && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 flex-1 break-all text-sm font-semibold">{name}</p>
            <RenameFileDialog file={file} name={name} disabled={busy} onSave={(next) => {
              if (next !== name) uploadId.current = undefined;
              setName(next);
              setError("");
            }} />
          </div>
        )}
        <button className="fs-button fs-primary" type="submit" form={formId} disabled={!file || busy}>
          {busy ? "Uploading…" : "Upload file"}
        </button>
      </DialogContent>
    </Dialog>
  );
}
