"use client";

import { useOrganization } from "@clerk/nextjs";
import { Archive, FolderClosed, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const destinations = [
  { href: "/dashboard/files", label: "All files", Icon: FolderClosed },
  { href: "/dashboard/favourites", label: "Favorites", Icon: Star },
  { href: "/dashboard/trash", label: "Trash", Icon: Trash2 },
];

export default function SideNav() {
  const pathname = usePathname();
  const { organization } = useOrganization();
  const workspaceName = organization?.name ?? "Personal workspace";

  return (
    <aside className="dashboard-sidebar fs-glass" id="dashboard-sidebar">
      <div className="sidebar-workspace">
        <span className="workspace-icon"><Archive size={19} aria-hidden="true" /></span>
        <div className="sidebar-workspace-copy"><strong>{workspaceName}</strong><small>{organization ? "Team workspace" : "Private library"}</small></div>
      </div>
      <p className="sidebar-label">Library</p>
      <nav className="dashboard-nav" aria-label="Library">
        {destinations.map(({ href, label, Icon }) => (
          <Link key={href} href={href} aria-label={label} title={label} aria-current={pathname === href ? "page" : undefined}>
            <Icon size={18} aria-hidden="true" /><span>{label}</span>
          </Link>
        ))}
      </nav>
    </aside>
  );
}
