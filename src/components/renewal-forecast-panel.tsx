"use client";

/*
 * What this file does:
 * Displays renewal forecasts and offers a focused update form for the selected account.
 * What calls it:
 * src/components/dashboard-app.tsx.
 * What it calls:
 * Mutation callbacks from src/hooks/use-renewal-forecasts.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Building forecast edits as disconnected UI state and forgetting that attribution needs a concrete completed playbook id.
 */

import { useState } from "react";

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

function ForecastEditor({
  selectedAccountId,
  selectedAccountName,
  selectedForecast,
  completedPlaybookOptions,
  isSaving,
  onSave,
}: {
  selectedAccountId: string | null;
  selectedAccountName: string;
  selectedForecast: ForecastRow | null;
  completedPlaybookOptions: Array<{ id: string; label: string }>;
  isSaving: boolean;
  onSave: (input: {
    accountId: string;
    status: string;
    confidencePercent: number;
    forecastAmount: number;
    notes: string;
    attributedPlaybookRunId?: string | null;
  }) => void;
}) {
  const [status, setStatus] = useState(selectedForecast?.status ?? "AT_RISK");
  const [confidencePercent, setConfidencePercent] = useState(
    selectedForecast?.confidencePercent ?? 55,
  );
  const [forecastAmount, setForecastAmount] = useState(
    selectedForecast?.forecastAmount ?? 0,
  );
  const [notes, setNotes] = useState(
    selectedForecast?.notes ??
      "Update renewal expectations based on latest account evidence.",
  );
  const [attributedPlaybookRunId, setAttributedPlaybookRunId] = useState<string>(
    selectedForecast?.attributedPlaybookRunId ?? "",
  );

  if (!selectedAccountId) {
    return null;
  }

  return (
    <form
      className="mt-6 rounded-3xl border border-white/10 bg-white/5 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({
          accountId: selectedAccountId,
          status,
          confidencePercent,
          forecastAmount,
          notes,
          attributedPlaybookRunId: attributedPlaybookRunId || null,
        });
      }}
    >
      <p className="text-sm font-medium text-white">Update {selectedAccountName}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <select
          className="rounded-2xl border border-white/10 bg-[var(--color-ink-900)] px-4 py-3 text-sm text-white outline-none"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="ON_TRACK">On track</option>
          <option value="AT_RISK">At risk</option>
          <option value="COMMITTED_EXPANSION">Committed expansion</option>
          <option value="CHURNED">Churned</option>
        </select>
        <input
          type="number"
          className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none"
          value={confidencePercent}
          onChange={(event) => setConfidencePercent(Number(event.target.value))}
        />
        <input
          type="number"
          className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none"
          value={forecastAmount}
          onChange={(event) => setForecastAmount(Number(event.target.value))}
        />
        <select
          className="rounded-2xl border border-white/10 bg-[var(--color-ink-900)] px-4 py-3 text-sm text-white outline-none"
          value={attributedPlaybookRunId}
          onChange={(event) => setAttributedPlaybookRunId(event.target.value)}
        >
          <option value="">No attributed action</option>
          {completedPlaybookOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <textarea
        className="mt-3 min-h-24 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none"
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
      />
      <button
        type="submit"
        disabled={isSaving}
        className="mt-3 rounded-2xl bg-white px-4 py-3 font-medium text-[var(--color-ink-950)] transition hover:bg-[var(--color-mint-400)] disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isSaving ? "Saving..." : "Save forecast"}
      </button>
    </form>
  );
}

export function RenewalForecastPanel({
  selectedAccountId,
  selectedAccountName,
  selectedForecast,
  completedPlaybookOptions,
  forecasts,
  isSaving,
  onSave,
}: {
  selectedAccountId: string | null;
  selectedAccountName: string;
  selectedForecast: ForecastRow | null;
  completedPlaybookOptions: Array<{ id: string; label: string }>;
  forecasts: ForecastRow[];
  isSaving: boolean;
  onSave: (input: {
    accountId: string;
    status: string;
    confidencePercent: number;
    forecastAmount: number;
    notes: string;
    attributedPlaybookRunId?: string | null;
  }) => void;
}) {
  return (
    <section className="panel rounded-[2rem] p-6">
      <p className="eyebrow">Renewal Forecasts</p>
      <h2 className="mt-2 text-2xl font-semibold text-white">Commercial outlook</h2>

      <div className="mt-5 space-y-3">
        {forecasts.map((forecast) => (
          <article
            key={forecast.id}
            className="rounded-3xl border border-white/10 bg-white/5 p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-white">{forecast.accountName}</p>
                <p className="text-xs text-[var(--color-muted)]">
                  {forecast.status} · {forecast.confidencePercent}% confidence
                </p>
              </div>
              <p className="text-sm font-medium text-[var(--color-cyan-300)]">
                ${forecast.forecastAmount.toLocaleString()}
              </p>
            </div>
            <p className="mt-3 text-sm text-[var(--color-copy)]">{forecast.notes}</p>
          </article>
        ))}
      </div>

      <ForecastEditor
        key={selectedForecast?.id ?? selectedAccountId ?? "forecast-editor"}
        selectedAccountId={selectedAccountId}
        selectedAccountName={selectedAccountName}
        selectedForecast={selectedForecast}
        completedPlaybookOptions={completedPlaybookOptions}
        isSaving={isSaving}
        onSave={onSave}
      />
    </section>
  );
}
