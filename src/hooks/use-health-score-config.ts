/*
 * What this file does:
 * Fetches the active health score config and exposes mutations for updates and manual recalculation.
 * What calls it:
 * src/components/dashboard-app.tsx and src/components/health-config-panel.tsx.
 * What it calls:
 * React Query plus src/lib/http/api-client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Updating config without invalidating account and detail queries that render the downstream score outputs.
 */

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/http/api-client";
import type { HealthScoreConfig } from "@/lib/domain/models";

type HealthScoreConfigResponse = {
  config: HealthScoreConfig;
};

export function useHealthScoreConfig(enabled = true) {
  const queryClient = useQueryClient();

  const configQuery = useQuery({
    queryKey: ["health-score-config"],
    enabled,
    queryFn: () => apiFetch<HealthScoreConfigResponse>("/api/admin/health-score-config"),
  });

  const updateConfigMutation = useMutation({
    mutationFn: (input: {
      components: HealthScoreConfig["components"];
    }) =>
      apiFetch("/api/admin/health-score-config", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["health-score-config"] }),
        queryClient.invalidateQueries({ queryKey: ["accounts"] }),
        queryClient.invalidateQueries({ queryKey: ["account-detail"] }),
      ]);
    },
  });

  const recalculateMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/admin/jobs/recalculate-health", {
        method: "POST",
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["accounts"] }),
        queryClient.invalidateQueries({ queryKey: ["account-detail"] }),
      ]);
    },
  });

  return {
    ...configQuery,
    updateConfigMutation,
    recalculateMutation,
  };
}
