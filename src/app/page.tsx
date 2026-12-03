import { auth } from "@clerk/nextjs/server";
import { ArrowDown, ArrowRight, FolderSearch, History, UsersRound } from "lucide-react";
import Link from "next/link";
import Header, { OpenWorkspace } from "@/components/global/header";
import { Brand } from "@/components/global/brand";
import { WorkspacePreview } from "./_components/workspace-preview";

const workflow = [
  { title: "Find the right file", description: "Search by name or filter by format. Star the files you come back to often.", Icon: FolderSearch },
  { title: "Work together", description: "Switch between your personal library and shared team workspaces. Updates appear as your team makes them.", Icon: UsersRound },
  { title: "Recover what you removed", description: "Move a file to Trash and restore it within 30 days. File owners and workspace admins control removal.", Icon: History },
];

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
          <WorkspacePreview />
        </section>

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
