import { createRoot } from "react-dom/client";
import "@fontsource-variable/manrope";
import "@/app/globals.css";
import "@/app/filestore.css";
import "@/app/dashboard/dashboard.css";
import { DashboardFrame } from "@/app/dashboard/dashboard-frame";
import FileBrowser from "@/app/dashboard/_components/file-browser";
import { Toaster } from "@/components/ui/toaster";
import { restoreAppearance } from "@/lib/appearance";

restoreAppearance();

const root = document.getElementById("root");
if (!root) throw new Error("Dashboard fixture root is missing");

const pathname = window.location.pathname;
const view = pathname.endsWith("/trash") ? "trash" : pathname.endsWith("/favourites") ? "favorites" : "files";

createRoot(root).render(
  <DashboardFrame>
    <FileBrowser view={view} />
    <Toaster />
  </DashboardFrame>,
);
