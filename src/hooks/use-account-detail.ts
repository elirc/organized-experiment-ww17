/*
 * What this file does:
 * Loads a single account detail payload and exposes mutations for playbook creation and status updates.
 * What calls it:
 * src/components/dashboard-app.tsx and src/components/account-detail-panel.tsx.
 * What it calls:
 * React Query plus src/lib/http/api-client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Invalidating only the detail query and forgetting that account list health indicators also need refreshing after workflow changes.
 */

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/http/api-client";

type AccountDetailResponse = {
  account: Record<string, unknown>;
  latestSnapshot: {
    overallScore: number;
    status: string;
    breakdown: Array<{
      label: string;
      signalType: string;
      rawValue: number;
      normalizedScore: number;
      weightedContribution: number;
      weightPercent: number;
    }>;
  } | null;
  playbookRuns: Array<Record<string, unknown>>;
  renewalForecast: Record<string, unknown> | null;
};

export function useAccountDetail(accountId: string | null) {
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ["account-detail", accountId],
    queryFn: () => apiFetch<AccountDetailResponse>(`/api/accounts/${accountId}`),
    enabled: Boolean(accountId),
  });

  const createPlaybookMutation = useMutation({
    mutationFn: (input: {
      type: string;
      dueDate: string;
      notes: string;
      ownerUserId: string;
    }) =>
      apiFetch(`/api/accounts/${accountId}/playbook-runs`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["account-detail", accountId] }),
        queryClient.invalidateQueries({ queryKey: ["accounts"] }),
      ]);
    },
  });

  const updatePlaybookStatusMutation = useMutation({
    mutationFn: (input: { playbookRunId: string; status: string; outcome?: string }) =>
      apiFetch(`/api/playbook-runs/${input.playbookRunId}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: input.status,
          outcome: input.outcome,
        }),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["account-detail", accountId] }),
        queryClient.invalidateQueries({ queryKey: ["accounts"] }),
        queryClient.invalidateQueries({ queryKey: ["renewal-forecasts"] }),
      ]);
    },
  });

  return {
    ...detailQuery,
    createPlaybookMutation,
    updatePlaybookStatusMutation,
  };
}
