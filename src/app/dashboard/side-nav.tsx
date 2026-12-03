"use client";

import { FolderClosed, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const destinations = [
  { href: "/dashboard/files", label: "All files", Icon: FolderClosed },
  { href: "/dashboard/favourites", label: "Favorites", Icon: Star },
  { href: "/dashboard/trash", label: "Trash", Icon: Trash2 },
];

export default function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="dashboard-nav" aria-label="Library">
      {destinations.map(({ href, label, Icon }) => (
        <Link key={href} href={href} aria-label={label} title={label}
          onClick={onNavigate} aria-current={pathname === href ? "page" : undefined}>
          <Icon size={18} aria-hidden="true" /><span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
