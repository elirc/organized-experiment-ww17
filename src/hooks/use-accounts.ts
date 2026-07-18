/*
 * What this file does:
 * Fetches the account portfolio with optional search and health status filters.
 * What calls it:
 * src/components/dashboard-app.tsx and src/components/portfolio-panel.tsx.
 * What it calls:
 * React Query plus src/lib/http/api-client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Forgetting to include filters in the query key and then wondering why stale results stay on screen.
 */

"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/http/api-client";
import type { AccountSummary } from "@/lib/domain/models";

type AccountsResponse = {
  accounts: AccountSummary[];
};

export function useAccounts(
  filters: { search?: string; status?: string },
  enabled = true,
) {
  return useQuery({
    queryKey: ["accounts", filters],
    enabled,
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters.search) {
        params.set("search", filters.search);
      }
      if (filters.status) {
        params.set("status", filters.status);
      }

      return apiFetch<AccountsResponse>(`/api/accounts?${params.toString()}`);
    },
  });
}
