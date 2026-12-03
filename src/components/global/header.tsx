"use client";

import { SignInButton, SignUpButton, useAuth } from "@clerk/nextjs";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Brand } from "./brand";
import { AppearanceToggle } from "./appearance-toggle";

export function OpenWorkspace({ className = "fs-button fs-primary", children }: {
  className?: string;
  children: React.ReactNode;
}) {
  const { userId } = useAuth();
  if (userId) {
    return <Link className={className} href="/dashboard/files">{children}</Link>;
  }
  return (
    <SignUpButton mode="modal">
      <button className={className} type="button">{children}</button>
    </SignUpButton>
  );
}

export default function Header() {
  const { userId } = useAuth();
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
          <OpenWorkspace className="fs-button fs-dark">
            Open workspace <ArrowUpRight aria-hidden="true" size={15} />
          </OpenWorkspace>
        </div>
      </div>
    </header>
  );
}
