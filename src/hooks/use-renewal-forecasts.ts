/*
 * What this file does:
 * Fetches renewal forecasts and exposes a write mutation for forecast changes.
 * What calls it:
 * src/components/dashboard-app.tsx and src/components/renewal-forecast-panel.tsx.
 * What it calls:
 * React Query plus src/lib/http/api-client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Forgetting to refresh the account detail view when a forecast changes because the mutation "belongs" to a different screen section.
 */

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/http/api-client";

type RenewalForecastsResponse = {
  forecasts: Array<Record<string, unknown>>;
};

export function useRenewalForecasts(enabled = true) {
  const queryClient = useQueryClient();

  const forecastsQuery = useQuery({
    queryKey: ["renewal-forecasts"],
    enabled,
    queryFn: () => apiFetch<RenewalForecastsResponse>("/api/renewal-forecasts"),
  });

  const upsertForecastMutation = useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch("/api/renewal-forecasts", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["renewal-forecasts"] }),
        queryClient.invalidateQueries({ queryKey: ["account-detail"] }),
      ]);
    },
  });

  return {
    ...forecastsQuery,
    upsertForecastMutation,
  };
}
