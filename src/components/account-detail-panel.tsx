"use client";

/*
 * What this file does:
 * Renders the active account detail, score breakdown, and playbook workflow controls.
 * What calls it:
 * src/components/dashboard-app.tsx.
 * What it calls:
 * Mutation callbacks passed down from src/hooks/use-account-detail.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Letting the detail panel mutate raw route payloads instead of sending explicit workflow requests.
 */

import { useState } from "react";

type AccountDetailPanelProps = {
  sessionUserId: string;
  detail: {
    account: {
      id: string;
      name: string;
      segment: string;
      supportTier: string;
      renewalDate: string;
      usage30d: number;
      supportTickets30d: number;
      npsScore: number;
      engagementScore30d: number;
      contractValue: number;
    };
    latestSnapshot: {
      overallScore: number;
      status: string;
      breakdown: Array<{
        label: string;
        rawValue: number;
        normalizedScore: number;
        weightedContribution: number;
        weightPercent: number;
      }>;
    } | null;
    playbookRuns: Array<{
      id: string;
      type: string;
      status: string;
      dueDate: string;
      notes: string;
      outcome: string | null;
    }>;
  } | null;
  isPending: boolean;
  onCreatePlaybook: (input: {
    type: string;
    dueDate: string;
    notes: string;
    ownerUserId: string;
  }) => void;
  onAdvancePlaybook: (input: {
    playbookRunId: string;
    status: string;
    outcome?: string;
  }) => void;
};

function nextAction(status: string) {
  if (status === "TODO") {
    return { label: "Start", status: "IN_PROGRESS" };
  }
  if (status === "IN_PROGRESS") {
    return { label: "Complete", status: "COMPLETED" };
  }
  return null;
}

export function AccountDetailPanel({
  sessionUserId,
  detail,
  isPending,
  onCreatePlaybook,
  onAdvancePlaybook,
}: AccountDetailPanelProps) {
  const [playbookType, setPlaybookType] = useState("CHECK_IN_CALL");
  const [notes, setNotes] = useState("Customer risk review and next-step alignment.");
  const [dueDate, setDueDate] = useState("2026-04-18T17:00:00.000Z");

  const headline = !detail?.latestSnapshot
    ? "Health snapshot not calculated yet."
    : `${detail.latestSnapshot.status} at score ${detail.latestSnapshot.overallScore}`;

  if (!detail) {
    return (
      <section className="panel rounded-[2rem] p-6">
        <p className="eyebrow">Account Detail</p>
        <p className="mt-4 text-[var(--color-muted)]">
          Select an account from the portfolio to inspect its signals and workflow.
        </p>
      </section>
    );
  }

  return (
    <section className="panel rounded-[2rem] p-6">
      <p className="eyebrow">Account Detail</p>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white">{detail.account.name}</h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            {detail.account.segment} · {detail.account.supportTier} support · renews{" "}
            {new Date(detail.account.renewalDate).toLocaleDateString()}
          </p>
          <p className="mt-3 text-sm text-[var(--color-cyan-300)]">{headline}</p>
        </div>
        <div className="rounded-3xl border border-white/10 bg-white/5 px-5 py-4 text-right">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--color-muted)]">
            Contract
          </p>
          <p className="mt-2 text-2xl font-semibold text-white">
            ${detail.account.contractValue.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-4">
        <article className="rounded-3xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-[var(--color-muted)]">Usage 30d</p>
          <p className="mt-2 text-xl font-semibold text-white">{detail.account.usage30d}</p>
        </article>
        <article className="rounded-3xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-[var(--color-muted)]">Support Tickets</p>
          <p className="mt-2 text-xl font-semibold text-white">
            {detail.account.supportTickets30d}
          </p>
        </article>
        <article className="rounded-3xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-[var(--color-muted)]">NPS</p>
          <p className="mt-2 text-xl font-semibold text-white">{detail.account.npsScore}</p>
        </article>
        <article className="rounded-3xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-[var(--color-muted)]">Engagement</p>
          <p className="mt-2 text-xl font-semibold text-white">
            {detail.account.engagementScore30d}
          </p>
        </article>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h3 className="text-lg font-semibold text-white">Score breakdown</h3>
          <div className="mt-4 space-y-3">
            {detail.latestSnapshot?.breakdown.map((item) => (
              <article
                key={item.label}
                className="rounded-3xl border border-white/10 bg-white/5 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-white">{item.label}</p>
                    <p className="text-xs text-[var(--color-muted)]">
                      Raw {item.rawValue} · Weight {item.weightPercent}%
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-[var(--color-cyan-300)]">
                      {item.normalizedScore}/100
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">
                      +{item.weightedContribution} contribution
                    </p>
                  </div>
                </div>
              </article>
            )) ?? (
              <p className="text-sm text-[var(--color-muted)]">No health breakdown yet.</p>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-white">Playbook execution</h3>
          <form
            className="mt-4 rounded-3xl border border-white/10 bg-white/5 p-4"
            onSubmit={(event) => {
              event.preventDefault();
              onCreatePlaybook({
                type: playbookType,
                dueDate,
                notes,
                ownerUserId: sessionUserId,
              });
            }}
          >
            <div className="grid gap-3">
              <select
                className="rounded-2xl border border-white/10 bg-[var(--color-ink-900)] px-4 py-3 text-sm text-white outline-none"
                value={playbookType}
                onChange={(event) => setPlaybookType(event.target.value)}
              >
                <option value="CHECK_IN_CALL">Check-in call</option>
                <option value="EBR_SCHEDULING">EBR scheduling</option>
                <option value="EXECUTIVE_ESCALATION">Executive escalation</option>
              </select>
              <input
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
              <textarea
                className="min-h-24 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
              <button
                type="submit"
                disabled={isPending}
                className="rounded-2xl bg-white px-4 py-3 font-medium text-[var(--color-ink-950)] transition hover:bg-[var(--color-cyan-300)] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isPending ? "Saving..." : "Launch playbook"}
              </button>
            </div>
          </form>

          <div className="mt-4 space-y-3">
            {detail.playbookRuns.map((run) => {
              const next = nextAction(run.status);

              return (
                <article
                  key={run.id}
                  className="rounded-3xl border border-white/10 bg-white/5 p-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium text-white">{run.type}</p>
                      <p className="mt-1 text-xs text-[var(--color-muted)]">
                        {run.status} · due {new Date(run.dueDate).toLocaleDateString()}
                      </p>
                      <p className="mt-3 text-sm text-[var(--color-copy)]">{run.notes}</p>
                    </div>
                    {next ? (
                      <button
                        type="button"
                        disabled={isPending}
                        className="rounded-full border border-white/15 px-3 py-2 text-xs text-[var(--color-cyan-300)] transition hover:border-[var(--color-cyan-300)] disabled:cursor-not-allowed disabled:opacity-70"
                        onClick={() =>
                          onAdvancePlaybook({
                            playbookRunId: run.id,
                            status: next.status,
                            outcome:
                              next.status === "COMPLETED"
                                ? "Outcome captured via demo completion."
                                : undefined,
                          })
                        }
                      >
                        {next.label}
                      </button>
                    ) : null}
                  </div>
                  {run.outcome ? (
                    <p className="mt-3 text-xs text-[var(--color-mint-400)]">
                      Outcome: {run.outcome}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
