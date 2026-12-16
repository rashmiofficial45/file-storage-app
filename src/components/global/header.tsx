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
    <header className="site-header">
      <div className="site-nav">
        <Brand />
        <nav className="site-nav-links" aria-label="Main navigation">
          <a href="#workspace">Live preview</a>
          <a href="#workflow">Features</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="site-nav-actions">
          <AppearanceToggle />
          {userId ? (
            <Link className="fs-button fs-dark" href="/dashboard/files">
              Workspace <ArrowUpRight aria-hidden="true" size={16} />
            </Link>
          ) : (
            <SignInButton mode="modal">
              <button type="button" className="fs-button fs-dark">
                Sign in <ArrowUpRight aria-hidden="true" size={16} />
              </button>
            </SignInButton>
          )}
        </div>
      </div>
    </header>
  );
}
