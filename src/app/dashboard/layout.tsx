import "./dashboard.css";
import { auth } from "@clerk/nextjs/server";
import { ConvexClientProvider } from "../ConvexClientProvider";
import { DashboardFrame } from "./dashboard-frame";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await auth.protect();

  return (
    <ConvexClientProvider>
      <link rel="preconnect" href={process.env.NEXT_PUBLIC_CONVEX_URL} crossOrigin="anonymous" />
      <DashboardFrame>{children}</DashboardFrame>
    </ConvexClientProvider>
  );
}
