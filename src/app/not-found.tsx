import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { Brand } from "@/components/global/brand";

export default function NotFound() {
  return (
    <main className="not-found">
      <Brand />
      <div className="fs-surface">
        <FileQuestion size={32} aria-hidden="true" />
        <h1>Page not found</h1>
        <p>This address may have changed or been removed.</p>
        <Link href="/" className="fs-button fs-primary"><ArrowLeft size={17} aria-hidden="true" /> Return home</Link>
      </div>
    </main>
  );
}
