"use client";

/*
 * What this file does:
 * Orchestrates the dashboard shell by connecting auth, portfolio, detail, config, and renewal hooks.
 * What calls it:
 * src/app/page.tsx.
 * What it calls:
 * The client hooks in src/hooks and the presentational dashboard panels.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Pulling business rules into this component instead of keeping it focused on view orchestration and user intent.
 */

import { useState } from "react";
import { AccountDetailPanel } from "@/components/account-detail-panel";
import { HealthConfigPanel } from "@/components/health-config-panel";
import { LoginPanel } from "@/components/login-panel";
import { PortfolioPanel } from "@/components/portfolio-panel";
import { RenewalForecastPanel } from "@/components/renewal-forecast-panel";
import { useAccountDetail } from "@/hooks/use-account-detail";
import { useAccounts } from "@/hooks/use-accounts";
import { useBootstrap } from "@/hooks/use-bootstrap";
import { useHealthScoreConfig } from "@/hooks/use-health-score-config";
import { useRenewalForecasts } from "@/hooks/use-renewal-forecasts";
import type { AccountSummary, HealthScoreConfig, UserRole } from "@/lib/domain/models";

type ForecastRow = {
  id: string;
  accountId: string;
  accountName: string;
  status: string;
  confidencePercent: number;
  forecastAmount: number;
  notes: string;
  attributedPlaybookRunId: string | null;
};

export function DashboardApp() {
  const bootstrap = useBootstrap();
  const session = bootstrap.data?.session ?? null;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const accountsQuery = useAccounts({ search, status }, Boolean(session));
  const configQuery = useHealthScoreConfig(Boolean(session));
  const renewalsQuery = useRenewalForecasts(Boolean(session));
  const [selectedAccountIdState, setSelectedAccountId] = useState<string | null>(null);

  const accounts = (accountsQuery.data?.accounts ?? []) as AccountSummary[];
  const config = configQuery.data?.config as HealthScoreConfig | undefined;
  const forecasts = (renewalsQuery.data?.forecasts ?? []) as ForecastRow[];
  const selectedAccountId =
    session && accounts.some((account) => account.id === selectedAccountIdState)
      ? selectedAccountIdState
      : (accounts[0]?.id ?? null);
  const detailQuery = useAccountDetail(selectedAccountId);

  const selectedForecast = forecasts.find(
    (forecast) => forecast.accountId === selectedAccountId,
  ) ?? null;

  const selectedAccountName =
    accounts.find((account) => account.id === selectedAccountId)?.name ?? "Selected account";

  const completedPlaybookOptions =
    ((detailQuery.data?.playbookRuns ?? []) as Array<{
      id: string;
      type: string;
      status: string;
    }>)
      .filter((run) => run.status === "COMPLETED")
      .map((run) => ({
        id: run.id,
        label: run.type,
      }));

  const scores = accounts
    .map((account) => account.healthSnapshot?.overallScore)
    .filter((value): value is number => typeof value === "number");
  const summary = {
    avgScore: scores.length
      ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length)
      : 0,
    atRiskCount: accounts.filter((account) => account.healthSnapshot?.status === "AT_RISK")
      .length,
    watchlistCount: accounts.filter(
      (account) => account.healthSnapshot?.status === "WATCHLIST",
    ).length,
    expansionCount: forecasts.filter(
      (forecast) => forecast.status === "COMMITTED_EXPANSION",
    ).length,
  };

  if (bootstrap.isLoading) {
    return (
      <main className="mx-auto flex min-h-screen max-w-6xl items-center justify-center px-6">
        <p className="text-sm text-[var(--color-muted)]">Loading SignalDesk...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <LoginPanel
        demoUsers={bootstrap.data?.demoUsers ?? []}
        tenants={bootstrap.data?.tenants ?? []}
        demoPassword={bootstrap.data?.demoPassword ?? "demo-password"}
        isPending={bootstrap.loginMutation.isPending}
        errorMessage={bootstrap.loginMutation.error?.message}
        onSubmit={(input) => bootstrap.loginMutation.mutate(input)}
      />
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-8">
      <header className="mb-8 flex flex-col gap-4 rounded-[2rem] border border-white/10 bg-white/5 px-6 py-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="eyebrow">SignalDesk</p>
          <h1 className="mt-2 text-3xl font-semibold text-white">
            Customer health and action console
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Signed in as {session.user.name} ({session.user.role}) for tenant {session.tenantId}
          </p>
        </div>
        <button
          type="button"
          onClick={() => bootstrap.logoutMutation.mutate()}
          className="rounded-full border border-white/15 px-4 py-2 text-sm text-white transition hover:border-[var(--color-cyan-300)]"
        >
          Sign out
        </button>
      </header>

      <section className="mb-8 grid gap-4 md:grid-cols-4">
        <article className="panel rounded-[2rem] p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">
            Avg health
          </p>
          <p className="mt-3 text-3xl font-semibold text-white">{summary.avgScore}</p>
        </article>
        <article className="panel rounded-[2rem] p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">
            At risk
          </p>
          <p className="mt-3 text-3xl font-semibold text-[var(--color-red-400)]">
            {summary.atRiskCount}
          </p>
        </article>
        <article className="panel rounded-[2rem] p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">
            Watchlist
          </p>
          <p className="mt-3 text-3xl font-semibold text-[var(--color-amber-400)]">
            {summary.watchlistCount}
          </p>
        </article>
        <article className="panel rounded-[2rem] p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">
            Expansion commits
          </p>
          <p className="mt-3 text-3xl font-semibold text-[var(--color-mint-400)]">
            {summary.expansionCount}
          </p>
        </article>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <PortfolioPanel
          accounts={accounts}
          selectedAccountId={selectedAccountId}
          search={search}
          status={status}
          onSearchChange={setSearch}
          onStatusChange={setStatus}
          onSelectAccount={setSelectedAccountId}
        />
        <AccountDetailPanel
          sessionUserId={session.user.id}
          detail={detailQuery.data as never}
          isPending={
            detailQuery.createPlaybookMutation.isPending
            || detailQuery.updatePlaybookStatusMutation.isPending
          }
          onCreatePlaybook={(input) => detailQuery.createPlaybookMutation.mutate(input)}
          onAdvancePlaybook={(input) =>
            detailQuery.updatePlaybookStatusMutation.mutate(input)
          }
        />
        <HealthConfigPanel
          role={session.user.role as UserRole}
          config={config}
          isSaving={
            configQuery.updateConfigMutation.isPending
            || configQuery.recalculateMutation.isPending
          }
          onSave={(input) => configQuery.updateConfigMutation.mutate(input)}
          onRecalculate={() => configQuery.recalculateMutation.mutate()}
        />
        <RenewalForecastPanel
          selectedAccountId={selectedAccountId}
          selectedAccountName={selectedAccountName}
          selectedForecast={selectedForecast}
          completedPlaybookOptions={completedPlaybookOptions}
          forecasts={forecasts}
          isSaving={renewalsQuery.upsertForecastMutation.isPending}
          onSave={(input) => renewalsQuery.upsertForecastMutation.mutate(input)}
        />
      </div>

      {accountsQuery.error || detailQuery.error || configQuery.error || renewalsQuery.error ? (
        <div className="mt-6 rounded-3xl border border-[var(--color-red-400)]/40 bg-[var(--color-red-400)]/10 px-5 py-4 text-sm text-[var(--color-red-400)]">
          {accountsQuery.error?.message
            ?? detailQuery.error?.message
            ?? configQuery.error?.message
            ?? renewalsQuery.error?.message}
        </div>
      ) : null}
    </main>
  );
}
