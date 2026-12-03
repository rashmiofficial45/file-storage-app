"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { OrganizationSwitcher, UserButton, useAuth } from "@clerk/nextjs";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { usePathname } from "next/navigation";
import { AppearanceToggle } from "@/components/global/appearance-toggle";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import SideNav from "./side-nav";
import { WorkspaceSearchControls, WorkspaceSearchTrigger } from "./_components/search-bar";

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

function WorkspaceSwitcher() {
  const slot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = slot.current;
    if (!container) return;

    // Clerk supplies the switcher's name via aria-label and renders its current workspace separately.
    function labelTrigger() {
      const trigger = container?.querySelector<HTMLButtonElement>("button.workspace-trigger");
      const workspace = trigger?.querySelector(".account-identifier")?.textContent?.trim();
      if (!trigger || !workspace) return;
      const label = `${workspace}, workspace switcher`;
      if (trigger.getAttribute("aria-label") !== label) trigger.setAttribute("aria-label", label);
    }

    labelTrigger();
    const observer = new MutationObserver(labelTrigger);
    observer.observe(container, { subtree: true, childList: true, characterData: true, attributeFilter: ["aria-label"] });
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={slot} className="workspace-switcher-slot">
      <OrganizationSwitcher
        appearance={{ elements: {
          rootBox: "workspace-switcher",
          organizationSwitcherTrigger: "workspace-trigger",
          organizationPreviewTextContainer: "account-name",
          organizationPreviewMainIdentifier: "account-identifier",
          userPreviewTextContainer: "account-name",
          userPreviewMainIdentifier: "account-identifier",
          organizationSwitcherPopoverCard: "account-popover",
          organizationSwitcherPopoverMain: "account-popover-main",
          organizationSwitcherPreviewButton: "account-menu-row",
          organizationSwitcherPopoverActionButton: "account-menu-row",
          organizationSwitcherPopoverActionButtonIconBox: "account-menu-icon",
        } }}
      />
    </div>
  );
}

export function DashboardFrame({ children }: { children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const { orgId, userId } = useAuth();
  const searchScope = `${orgId ?? userId ?? ""}:${pathname}`;
  useEffect(() => {
    const narrowScreen = window.matchMedia("(max-width: 720px)");
    const closeDrawerOnDesktop = (event: MediaQueryListEvent) => {
      if (!event.matches) setDrawerOpen(false);
    };
    narrowScreen.addEventListener("change", closeDrawerOnDesktop);
    return () => narrowScreen.removeEventListener("change", closeDrawerOnDesktop);
  }, []);
  const collapsed = useSyncExternalStore(subscribeSidebar, getCollapsed, expandedOnServer);
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <div className="dashboard-shell" data-sidebar={collapsed ? "collapsed" : "expanded"}>
      <aside className="dashboard-sidebar fs-glass" id="dashboard-sidebar">
        <SideNav />
      </aside>
      <WorkspaceSearchControls scope={searchScope}>
        <div className="dashboard-frame">
          <header className="dashboard-header fs-glass">
            <div className="dashboard-header-inner">
              <div className="dashboard-brand">
                <button type="button" className="fs-icon-button fs-glass sidebar-toggle desktop-sidebar-toggle"
                  aria-label={toggleLabel} title={toggleLabel} aria-expanded={!collapsed} aria-controls="dashboard-sidebar"
                  onClick={() => {
                    const next = collapsed ? "expanded" : "collapsed";
                    try { localStorage.setItem(sidebarKey, next); }
                    catch { document.documentElement.dataset.sidebar = next; }
                    window.dispatchEvent(new Event(sidebarChange));
                  }}>
                  <ToggleIcon size={21} aria-hidden="true" />
                </button>
                <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                  <SheetTrigger asChild>
                    <button type="button" className="fs-icon-button fs-glass sidebar-toggle mobile-sidebar-toggle" aria-label="Open sidebar">
                      <PanelLeftOpen size={21} aria-hidden="true" />
                    </button>
                  </SheetTrigger>
                  <SheetContent side="left" className="dashboard-drawer fs-glass">
                    <SheetTitle className="sr-only">Workspace navigation</SheetTitle>
                    <SheetDescription className="sr-only">Open All files, Favorites, or Trash.</SheetDescription>
                    <SideNav onNavigate={() => setDrawerOpen(false)} />
                  </SheetContent>
                </Sheet>
                <WorkspaceSearchTrigger />
              </div>
              <div className="account-controls">
                <WorkspaceSwitcher />
                <AppearanceToggle />
                <div className="account-avatar-slot">
                  <UserButton appearance={{ elements: {
                      userButtonTrigger: "account-avatar-trigger",
                      userButtonPopoverCard: "account-popover",
                      userButtonPopoverMain: "account-popover-main",
                      userButtonPopoverActionButton: "account-menu-row",
                      userButtonPopoverActionButtonIconBox: "account-menu-icon",
                  } }} />
                </div>
              </div>
            </div>
          </header>
          <main className="dashboard-main" id="main-content">{children}</main>
        </div>
      </WorkspaceSearchControls>
    </div>
  );
}
