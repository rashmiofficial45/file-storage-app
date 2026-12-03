"use client";

import { useState } from "react";
import { Download, Ellipsis, RotateCcw, Star, Trash2 } from "lucide-react";
import { useMutation } from "convex/react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/use-toast";
import { api } from "../../../../convex/_generated/api";
import { TRASH_RETENTION_DAYS } from "../../../../convex/filePolicy";
import { fileHref, type FileEntry } from "./file-entry";

export default function FileCardAction({ file }: { file: FileEntry }) {
  const { toast } = useToast();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const moveToTrash = useMutation(api.files.deleteFile);
  const restore = useMutation(api.files.restoreFile);
  const favorite = useMutation(api.files.toggleFavourites);

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await action();
      setConfirm(false);
      toast({ title: message });
    } catch {
      toast({ title: "Couldn’t update the file", description: "Check your access and try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  if (file.shouldDelete) {
    return file.canManage ? (
      <button className="fs-button fs-secondary restore-button" type="button" disabled={busy}
        aria-label={`Restore ${file.name}`}
        onClick={() => void run(() => restore({ fileId: file._id }), "File restored")}>
        <RotateCcw size={16} aria-hidden="true" /> <span>Restore</span>
      </button>
    ) : null;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="fs-icon-button file-menu-trigger" type="button" aria-label={`Actions for ${file.name}`}>
            <Ellipsis size={20} aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="file-menu">
          <DropdownMenuItem asChild>
            <a href={fileHref(file, true)} download><Download size={16} /> Download</a>
          </DropdownMenuItem>
          <DropdownMenuItem disabled={busy} onSelect={() => {
            void run(() => favorite({ fileId: file._id }), file.isFavourited ? "Removed from Favorites" : "Added to Favorites");
          }}>
            <Star size={16} /> {file.isFavourited ? "Remove from Favorites" : "Add to Favorites"}
          </DropdownMenuItem>
          {file.canManage && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="danger-text" onSelect={() => setConfirm(true)}>
                <Trash2 size={16} /> Move to Trash
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirm} onOpenChange={(open) => { if (!busy) setConfirm(open); }}>
        <AlertDialogContent className="fs-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Move this file to Trash?</AlertDialogTitle>
            <AlertDialogDescription>
              {file.name} can be restored for {TRASH_RETENTION_DAYS} days. It will be removed permanently after that.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="fs-button fs-secondary" disabled={busy}>Cancel</AlertDialogCancel>
            <button className="fs-button fs-danger" type="button" disabled={busy}
              onClick={() => void run(() => moveToTrash({ fileId: file._id }), "Moved to Trash")}>
              {busy ? "Moving…" : "Move to Trash"}
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
