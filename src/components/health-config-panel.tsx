"use client";

/*
 * What this file does:
 * Presents the admin-facing health score configuration editor.
 * What calls it:
 * src/components/dashboard-app.tsx.
 * What it calls:
 * Mutation callbacks from src/hooks/use-health-score-config.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Letting this component own the "real" config state instead of treating the server response as canonical.
 */

import { useState } from "react";
import { hasPermission } from "@/lib/auth/permissions";
import type { HealthScoreConfig, UserRole } from "@/lib/domain/models";

function ConfigEditor({
  canWrite,
  config,
  isSaving,
  onSave,
}: {
  canWrite: boolean;
  config: HealthScoreConfig;
  isSaving: boolean;
  onSave: (input: { components: HealthScoreConfig["components"] }) => void;
}) {
  const [draft, setDraft] = useState<HealthScoreConfig["components"]>(config.components);
  const totalWeight = draft.reduce((sum, component) => sum + component.weightPercent, 0);

  return (
    <>
      <p className="mt-2 text-sm text-[var(--color-muted)]">
        Version {config.version} · total weight {totalWeight}%
      </p>

      <div className="mt-5 space-y-3">
        {draft.map((component, index) => (
          <article
            key={component.signalType}
            className="grid gap-3 rounded-3xl border border-white/10 bg-white/5 p-4 md:grid-cols-[1.2fr_0.5fr_0.6fr_0.6fr]"
          >
            <div>
              <p className="font-medium text-white">{component.label}</p>
              <p className="text-xs text-[var(--color-muted)]">{component.signalType}</p>
            </div>
            <label className="text-xs text-[var(--color-muted)]">
              Weight %
              <input
                type="number"
                disabled={!canWrite}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[var(--color-ink-900)] px-3 py-2 text-white outline-none"
                value={component.weightPercent}
                onChange={(event) =>
                  setDraft((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index
                        ? { ...item, weightPercent: Number(event.target.value) }
                        : item,
                    ),
                  )
                }
              />
            </label>
            <label className="text-xs text-[var(--color-muted)]">
              Floor
              <input
                type="number"
                disabled={!canWrite}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[var(--color-ink-900)] px-3 py-2 text-white outline-none"
                value={component.floorValue}
                onChange={(event) =>
                  setDraft((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index
                        ? { ...item, floorValue: Number(event.target.value) }
                        : item,
                    ),
                  )
                }
              />
            </label>
            <label className="text-xs text-[var(--color-muted)]">
              Target
              <input
                type="number"
                disabled={!canWrite}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[var(--color-ink-900)] px-3 py-2 text-white outline-none"
                value={component.targetValue}
                onChange={(event) =>
                  setDraft((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index
                        ? { ...item, targetValue: Number(event.target.value) }
                        : item,
                    ),
                  )
                }
              />
            </label>
          </article>
        ))}
      </div>

      {canWrite ? (
        <button
          type="button"
          onClick={() => onSave({ components: draft })}
          disabled={isSaving}
          className="mt-5 rounded-2xl bg-[var(--color-cyan-500)] px-4 py-3 font-medium text-[var(--color-ink-950)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSaving ? "Saving..." : "Publish config version"}
        </button>
      ) : (
        <p className="mt-5 text-sm text-[var(--color-muted)]">
          Your role can inspect the formula but cannot change it.
        </p>
      )}
    </>
  );
}

export function HealthConfigPanel({
  role,
  config,
  isSaving,
  onSave,
  onRecalculate,
}: {
  role: UserRole;
  config: HealthScoreConfig | undefined;
  isSaving: boolean;
  onSave: (input: { components: HealthScoreConfig["components"] }) => void;
  onRecalculate: () => void;
}) {
  const canWrite = hasPermission(role, "health-config:write");

  return (
    <section className="panel rounded-[2rem] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Admin Config</p>
          <h2 className="mt-2 text-2xl font-semibold text-white">
            Weighted health formula
          </h2>
        </div>
        <button
          type="button"
          onClick={onRecalculate}
          disabled={!canWrite || isSaving}
          className="rounded-full border border-white/15 px-4 py-2 text-sm text-[var(--color-cyan-300)] transition hover:border-[var(--color-cyan-300)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Recalculate now
        </button>
      </div>

      {config ? (
        <ConfigEditor
          key={config.id}
          canWrite={canWrite}
          config={config}
          isSaving={isSaving}
          onSave={onSave}
        />
      ) : (
        <p className="mt-5 text-sm text-[var(--color-muted)]">
          Config not loaded yet.
        </p>
      )}
    </section>
  );
}
