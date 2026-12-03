"use client";

import { useOrganization } from "@clerk/nextjs";
import { Archive, FolderClosed, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "@/components/global/brand";

const destinations = [
  { href: "/dashboard/files", label: "All files", Icon: FolderClosed },
  { href: "/dashboard/favourites", label: "Favorites", Icon: Star },
  { href: "/dashboard/trash", label: "Trash", Icon: Trash2 },
];

export default function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { organization } = useOrganization();

  return (
    <>
      <div className="sidebar-brand"><Brand /></div>
      <div className="sidebar-workspace">
        <span className="workspace-icon"><Archive size={19} aria-hidden="true" /></span>
        <div className="sidebar-workspace-copy">
          <strong>{organization?.name ?? "Personal workspace"}</strong>
          <small>{organization ? "Team workspace" : "Private library"}</small>
        </div>
      </div>
      <p className="sidebar-label">Library</p>
      <nav className="dashboard-nav" aria-label="Library">
        {destinations.map(({ href, label, Icon }) => (
          <Link key={href} href={href} aria-label={label} title={label}
            onClick={onNavigate} aria-current={pathname === href ? "page" : undefined}>
            <Icon size={18} aria-hidden="true" /><span>{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
