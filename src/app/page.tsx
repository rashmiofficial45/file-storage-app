import "./home.css";
import { ArrowDown, ArrowRight, FolderSearch, History, Layers2, Plus, UsersRound } from "lucide-react";
import Image from "next/image";
import Header, { OpenWorkspace } from "@/components/global/header";
import { Brand } from "@/components/global/brand";
import { MAX_UPLOAD_BYTES, TRASH_RETENTION_DAYS } from "../../convex/filePolicy";
import { WorkspacePreview } from "./_components/workspace-preview";
import folder from "./workspace-folder.webp";

const features = [
  {
    title: "Find a file fast",
    description: "Search by name, filter by format, or star a file to keep it in Favorites.",
    Icon: FolderSearch,
  },
  {
    title: "Keep work separate",
    description: "Switch between your own files and a shared workspace where everyone on the team sees updates.",
    Icon: UsersRound,
  },
  {
    title: "Undo a deletion",
    description: `Moved the wrong file to Trash? You have ${TRASH_RETENTION_DAYS} days to restore it to your workspace.`,
    Icon: History,
  },
];

const questions = [
  {
    question: "Which files can I upload?",
    answer: `FileStore supports PDF documents, CSV spreadsheets, and PNG or JPEG images up to ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB per file.`,
  },
  {
    question: "Do I need an account to try FileStore?",
    answer: "You can try the preview with sample files right here. Changes reset when you reload the page. Sign in to upload and manage your own files.",
  },
  {
    question: "Who can see my files?",
    answer: "Your personal workspace is just for you. Files you upload to a team workspace are visible to members of that team.",
  },
  {
    question: "Can I recover a deleted file?",
    answer: `Open Trash, choose the file, and select Restore within ${TRASH_RETENTION_DAYS} days. File owners and workspace admins can restore files before they’re permanently deleted.`,
  },
];

export default function Home() {
  return (
    <div className="landing">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Header />
      <main id="main-content" tabIndex={-1}>
        <section className="home-hero">
          <div className="hero-copy">
            <h1>Your files,<br /> <em>in order.</em></h1>
            <p>Keep documents, spreadsheets, and photos in one searchable workspace for you and your team.</p>
            <div className="hero-actions">
              <OpenWorkspace>
                Open your workspace <ArrowRight aria-hidden="true" size={18} />
              </OpenWorkspace>
              <a className="fs-button fs-secondary" href="#workspace">
                Try the preview <ArrowDown aria-hidden="true" size={17} />
              </a>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <Image src={folder} alt="" loading="eager" fetchPriority="high"
              sizes="(max-width: 760px) 88vw, (max-width: 1300px) 44vw, 570px" />
            <Layers2 strokeWidth={1.6} />
          </div>
        </section>

        <WorkspacePreview />

        <section id="workflow" className="workflow-shell" aria-labelledby="features-title">
          <h2 id="features-title">Everyday file management</h2>
          <div className="workflow-grid">
            {features.map(({ title, description, Icon }) => (
              <article key={title}>
                <span className="workflow-icon"><Icon size={25} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="home-faq" aria-labelledby="faq-title">
          <h2 id="faq-title">Common questions</h2>
          <div>
            {questions.map(({ question, answer }) => (
              <details key={question}>
                <summary>{question}<Plus size={20} aria-hidden="true" /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <Brand />
        <nav aria-label="Footer navigation">
          <a href="#workspace">Live preview</a>
          <a href="#workflow">Features</a>
          <a href="#faq">FAQ</a>
        </nav>
        <OpenWorkspace>
          Open workspace <ArrowRight aria-hidden="true" size={16} />
        </OpenWorkspace>
      </footer>
    </div>
  );
}
