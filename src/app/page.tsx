import { auth } from "@clerk/nextjs/server";
import { ArrowDown, ArrowRight, FolderSearch, History, UsersRound } from "lucide-react";
import Link from "next/link";
import Header, { OpenWorkspace } from "@/components/global/header";
import { Brand } from "@/components/global/brand";
import { FileGlyph, type FileKind } from "@/components/global/file-glyph";
import { MAX_UPLOAD_BYTES, TRASH_RETENTION_DAYS } from "../../convex/filePolicy";
import { WorkspacePreview } from "./_components/workspace-preview";

const workflow = [
  { title: "Find the right file", description: "Search by name or filter by format. Star the files you come back to often.", Icon: FolderSearch },
  { title: "Work together", description: "Switch between your personal library and shared team workspaces. Updates appear as your team makes them.", Icon: UsersRound },
  { title: "Recover what you removed", description: `Move a file to Trash and restore it within ${TRASH_RETENTION_DAYS} days. File owners and workspace admins control removal.`, Icon: History },
];

const formats = [
  { type: "pdf", name: "PDF", description: "Reports, briefs, and reference documents." },
  { type: "csv", name: "CSV", description: "Budgets, inventories, and data exports." },
  { type: "image", name: "PNG and JPEG", description: "Screenshots, photographs, and visual references." },
] satisfies { type: FileKind; name: string; description: string }[];

export default async function Home() {
  const { userId } = await auth();

  return (
    <>
      <Header />
      <main id="main-content">
        <section className="home-hero">
          <div className="hero-copy" data-enter>
            <h1>Your files,<br /> in order.</h1>
            <div className="hero-intro">
              <p>A focused workspace for the PDFs, spreadsheets, and images you use every day.</p>
              <div className="hero-actions">
                <OpenWorkspace signedIn={Boolean(userId)}>
                  Open your workspace <ArrowRight aria-hidden="true" size={18} />
                </OpenWorkspace>
                <a className="fs-button fs-secondary" href="#workspace">
                  Try the preview <ArrowDown aria-hidden="true" size={17} />
                </a>
              </div>
            </div>
          </div>
        </section>

        <WorkspacePreview />

        <section id="workflow" className="workflow-shell">
          <div className="workflow-inner">
            <h2>The file tasks you do every day</h2>
            <div className="workflow-grid">
              {workflow.map(({ title, description, Icon }) => (
                <article key={title}>
                  <span className="workflow-icon"><Icon size={24} aria-hidden="true" /></span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="home-formats" aria-labelledby="formats-title">
          <div>
            <h2 id="formats-title">The formats you work with</h2>
            <p>Upload files up to {MAX_UPLOAD_BYTES / (1024 * 1024)} MB each.</p>
          </div>
          <ul className="fs-glass">
            {formats.map(({ type, name, description }) => (
              <li key={type}>
                <FileGlyph type={type} />
                <div><h3>{name}</h3><p>{description}</p></div>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="site-footer">
        <Brand />
        <nav aria-label="Footer navigation">
          <Link href="#workspace">Workspace preview</Link>
          <Link href="#workflow">Workflow</Link>
        </nav>
        <OpenWorkspace signedIn={Boolean(userId)} className="fs-button fs-plain">
          Open workspace <ArrowRight aria-hidden="true" size={16} />
        </OpenWorkspace>
      </footer>
    </>
  );
}
