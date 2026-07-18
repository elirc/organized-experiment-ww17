"use client";

/*
 * What this file does:
 * Shows the account portfolio table and lets the user choose the active account.
 * What calls it:
 * src/components/dashboard-app.tsx.
 * What it calls:
 * It is presentational only.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Embedding fetch logic directly in the table component until it becomes impossible to test the selection behavior separately.
 */

import type { AccountSummary } from "@/lib/domain/models";

function statusTone(status: string | undefined) {
  if (status === "AT_RISK") {
    return "text-[var(--color-red-400)]";
  }
  if (status === "WATCHLIST") {
    return "text-[var(--color-amber-400)]";
  }
  return "text-[var(--color-mint-400)]";
}

export function PortfolioPanel({
  accounts,
  selectedAccountId,
  search,
  status,
  onSearchChange,
  onStatusChange,
  onSelectAccount,
}: {
  accounts: AccountSummary[];
  selectedAccountId: string | null;
  search: string;
  status: string;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onSelectAccount: (accountId: string) => void;
}) {
  return (
    <section className="panel rounded-[2rem] p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">Portfolio</p>
          <h2 className="mt-2 text-2xl font-semibold text-white">Risk-ranked accounts</h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search accounts"
            className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none"
          />
          <select
            value={status}
            onChange={(event) => onStatusChange(event.target.value)}
            className="rounded-2xl border border-white/10 bg-[var(--color-ink-900)] px-4 py-3 text-sm text-white outline-none"
          >
            <option value="">All health states</option>
            <option value="AT_RISK">At risk</option>
            <option value="WATCHLIST">Watchlist</option>
            <option value="HEALTHY">Healthy</option>
          </select>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-[var(--color-muted)]">
            <tr>
              <th className="pb-3 font-medium">Account</th>
              <th className="pb-3 font-medium">Owner</th>
              <th className="pb-3 font-medium">Health</th>
              <th className="pb-3 font-medium">Renewal</th>
              <th className="pb-3 font-medium">Playbooks</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((account) => (
              <tr
                key={account.id}
                onClick={() => onSelectAccount(account.id)}
                className={`cursor-pointer border-t border-white/6 transition hover:bg-white/5 ${
                  selectedAccountId === account.id ? "bg-white/8" : ""
                }`}
              >
                <td className="py-4">
                  <p className="font-medium text-white">{account.name}</p>
                  <p className="text-xs text-[var(--color-muted)]">
                    {account.segment} · ${account.contractValue.toLocaleString()}
                  </p>
                </td>
                <td className="py-4 text-[var(--color-copy)]">{account.ownerName}</td>
                <td className="py-4">
                  <p className={`font-medium ${statusTone(account.healthSnapshot?.status)}`}>
                    {account.healthSnapshot?.status ?? "Needs calculation"}
                  </p>
                  <p className="text-xs text-[var(--color-muted)]">
                    Score {account.healthSnapshot?.overallScore ?? "--"}
                  </p>
                </td>
                <td className="py-4 text-[var(--color-copy)]">
                  {new Date(account.renewalDate).toLocaleDateString()}
                </td>
                <td className="py-4 text-[var(--color-copy)]">{account.activePlaybookCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
