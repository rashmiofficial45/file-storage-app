"use client";

import { useSyncExternalStore } from "react";
import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { AppearanceMenu } from "@/components/global/appearance-menu";
import { Brand } from "@/components/global/brand";
import SideNav from "./side-nav";

const sidebarKey = "filestore-sidebar";
const sidebarChange = "filestore:sidebar";

function getCollapsed() {
  try { return localStorage.getItem(sidebarKey) === "collapsed"; }
  catch { return document.documentElement.dataset.sidebar === "collapsed"; }
}

function subscribeSidebar(listener: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key === sidebarKey || event.key === null) listener();
  };
  window.addEventListener("storage", sync);
  window.addEventListener(sidebarChange, listener);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(sidebarChange, listener);
  };
}

function expandedOnServer() {
  return false;
}

export function DashboardFrame({ children }: { children: React.ReactNode }) {
  const collapsed = useSyncExternalStore(subscribeSidebar, getCollapsed, expandedOnServer);
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <div className="dashboard-shell" data-sidebar={collapsed ? "collapsed" : "expanded"}>
      <header className="dashboard-header fs-glass">
        <div className="dashboard-brand">
          <button type="button" className="fs-icon-button sidebar-toggle" aria-label={toggleLabel}
            title={toggleLabel} aria-expanded={!collapsed} aria-controls="dashboard-sidebar"
            onClick={() => {
              const next = collapsed ? "expanded" : "collapsed";
              try { localStorage.setItem(sidebarKey, next); }
              catch { document.documentElement.dataset.sidebar = next; }
              window.dispatchEvent(new Event(sidebarChange));
            }}>
            <ToggleIcon size={21} aria-hidden="true" />
          </button>
          <Brand />
          <span><ChevronRight size={15} aria-hidden="true" /> Workspace</span>
        </div>
        <div className="account-controls">
          <OrganizationSwitcher
            appearance={{ elements: { rootBox: "workspace-switcher", organizationSwitcherTrigger: "workspace-trigger" } }}
          />
          <AppearanceMenu />
          <UserButton />
        </div>
      </header>
      <div className="dashboard-frame">
        <SideNav />
        <main className="dashboard-main" id="main-content">{children}</main>
      </div>
    </div>
  );
}
