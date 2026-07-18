/*
 * What this file does:
 * Loads the current session and demo login options, and exposes login/logout mutations.
 * What calls it:
 * src/components/dashboard-app.tsx and src/components/login-panel.tsx.
 * What it calls:
 * React Query plus src/lib/http/api-client.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Keeping auth state in component-local booleans instead of invalidating the shared session query after mutations.
 */

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/http/api-client";

type BootstrapResponse = {
  session: {
    token: string;
    tenantId: string;
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
    };
  } | null;
  demoUsers: Array<{
    email: string;
    role: string;
    tenantId: string;
  }>;
  tenants: Array<{ id: string; name: string }>;
  demoPassword: string;
};

export function useBootstrap() {
  const queryClient = useQueryClient();

  const bootstrapQuery = useQuery({
    queryKey: ["bootstrap"],
    queryFn: () => apiFetch<BootstrapResponse>("/api/bootstrap"),
  });

  const loginMutation = useMutation({
    mutationFn: (input: { email: string; password: string; tenantId?: string }) =>
      apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bootstrap"] }),
        queryClient.invalidateQueries({ queryKey: ["accounts"] }),
        queryClient.invalidateQueries({ queryKey: ["account-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["health-score-config"] }),
        queryClient.invalidateQueries({ queryKey: ["renewal-forecasts"] }),
      ]);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/auth/logout", {
        method: "POST",
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["bootstrap"] }),
        queryClient.invalidateQueries({ queryKey: ["accounts"] }),
        queryClient.invalidateQueries({ queryKey: ["account-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["health-score-config"] }),
        queryClient.invalidateQueries({ queryKey: ["renewal-forecasts"] }),
      ]);
    },
  });

  return {
    ...bootstrapQuery,
    loginMutation,
    logoutMutation,
  };
}
