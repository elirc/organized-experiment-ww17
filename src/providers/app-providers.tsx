"use client";

/*
 * What this file does:
 * Creates the React Query provider so client components can share API cache state.
 * What calls it:
 * src/app/layout.tsx wraps the application with this provider.
 * What it calls:
 * QueryClientProvider from @tanstack/react-query.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Recreating the QueryClient on every render and wondering why mutations never invalidate anything reliably.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
