import { SignInButton, SignUpButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Brand } from "./brand";
import { AppearanceToggle } from "./appearance-toggle";

export function OpenWorkspace({ signedIn, className = "fs-button fs-primary", children }: {
  signedIn: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  if (signedIn) {
    return <Link className={className} href="/dashboard/files">{children}</Link>;
  }
  return (
    <SignUpButton mode="modal">
      <button className={className} type="button">{children}</button>
    </SignUpButton>
  );
}

export default async function Header() {
  const { userId } = await auth();

  return (
    <header className="site-header fs-glass">
      <div className="site-nav">
        <Brand />
        <nav className="site-nav-links" aria-label="Main navigation">
          <Link href="/#workspace">Workspace</Link>
          <Link href="/#workflow">Workflow</Link>
        </nav>
        <div className="site-nav-actions">
          <AppearanceToggle />
          {!userId && (
            <SignInButton mode="modal">
              <button type="button" className="fs-button fs-plain">Sign in</button>
            </SignInButton>
          )}
          <OpenWorkspace signedIn={Boolean(userId)} className="fs-button fs-dark">
            Open workspace <ArrowUpRight aria-hidden="true" size={15} />
          </OpenWorkspace>
        </div>
      </div>
    </header>
  );
}
