/*
 * What this file does:
 * Serves the top-level dashboard page.
 * What calls it:
 * Next.js app router renders it for `/`.
 * What it calls:
 * src/components/dashboard-app.tsx.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Treating the page file as the place to hold all business logic instead of delegating quickly into purpose-built modules.
 */

import { DashboardApp } from "@/components/dashboard-app";

export default function HomePage() {
  return <DashboardApp />;
}
