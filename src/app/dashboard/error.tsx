"use client";

import { CloudOff } from "lucide-react";

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <section className="file-empty fs-surface dashboard-error">
      <span className="file-empty-icon"><CloudOff size={28} /></span>
      <h1>Files couldn’t load</h1>
      <p>Check your connection and try again.</p>
      <button type="button" className="fs-button fs-primary" onClick={reset}>Try again</button>
    </section>
  );
}
