"use client";

/*
 * What this file does:
 * Renders the unauthenticated login shell with demo user shortcuts and tenant selection.
 * What calls it:
 * src/components/dashboard-app.tsx.
 * What it calls:
 * The login mutation exposed by src/hooks/use-bootstrap.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * Building login UX that hides the current tenant context even though the backend depends on it.
 */

import { useState } from "react";

type LoginPanelProps = {
  demoUsers: Array<{
    email: string;
    role: string;
    tenantId: string;
  }>;
  tenants: Array<{ id: string; name: string }>;
  demoPassword: string;
  isPending: boolean;
  errorMessage?: string;
  onSubmit: (input: { email: string; password: string; tenantId?: string }) => void;
};

export function LoginPanel({
  demoUsers,
  tenants,
  demoPassword,
  isPending,
  errorMessage,
  onSubmit,
}: LoginPanelProps) {
  const [email, setEmail] = useState(demoUsers[0]?.email ?? "");
  const [tenantId, setTenantId] = useState(demoUsers[0]?.tenantId ?? tenants[0]?.id ?? "");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl items-center px-6 py-14">
      <section className="grid w-full gap-6 lg:grid-cols-[1.3fr_0.9fr]">
        <div className="panel rounded-[2rem] p-8 lg:p-12">
          <p className="eyebrow">Customer Success Control Plane</p>
          <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-white lg:text-6xl">
            Health scoring that turns risk signals into accountable action.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-[var(--color-muted)]">
            SignalDesk aggregates product usage, support load, NPS, contract value,
            and engagement into a configurable score. Red accounts surface to CSMs,
            playbooks capture follow-through, and renewal forecasts stay tied to the
            actions that moved the account.
          </p>
        </div>

        <aside className="panel rounded-[2rem] p-8">
          <p className="eyebrow">Demo Login</p>
          <h2 className="mt-3 text-2xl font-semibold text-white">Use seeded personas</h2>
          <p className="mt-3 text-sm leading-7 text-[var(--color-muted)]">
            Password for all demo users: <span className="font-medium text-white">{demoPassword}</span>
          </p>

          <div className="mt-6 space-y-3">
            {demoUsers.map((user) => (
              <button
                key={user.email}
                type="button"
                className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-[var(--color-cyan-300)]/40 hover:bg-white/10"
                onClick={() => {
                  setEmail(user.email);
                  setTenantId(user.tenantId);
                }}
              >
                <span>
                  <span className="block text-sm font-medium text-white">{user.email}</span>
                  <span className="block text-xs text-[var(--color-muted)]">{user.role}</span>
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-[var(--color-cyan-300)]">
                  Select
                </span>
              </button>
            ))}
          </div>

          <form
            className="mt-6 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit({
                email,
                password: demoPassword,
                tenantId,
              });
            }}
          >
            <label className="block text-sm text-[var(--color-muted)]">
              Email
              <input
                className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none ring-0"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>

            <label className="block text-sm text-[var(--color-muted)]">
              Tenant Context
              <select
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[var(--color-ink-900)] px-4 py-3 text-white outline-none"
                value={tenantId}
                onChange={(event) => setTenantId(event.target.value)}
              >
                {tenants.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name}
                  </option>
                ))}
              </select>
            </label>

            {errorMessage ? (
              <p className="rounded-2xl border border-[var(--color-red-400)]/40 bg-[var(--color-red-400)]/10 px-4 py-3 text-sm text-[var(--color-red-400)]">
                {errorMessage}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-2xl bg-[var(--color-cyan-500)] px-4 py-3 font-medium text-[var(--color-ink-950)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isPending ? "Signing in..." : "Enter dashboard"}
            </button>
          </form>
        </aside>
      </section>
    </main>
  );
}
