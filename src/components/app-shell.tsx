import React from 'react';

interface AppShellProps {
  title: string;
  subtitle?: string;
  userEmail?: string | null;
  onSignOut?: () => Promise<void> | void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  title,
  subtitle,
  userEmail,
  onSignOut,
  actions,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
                KërDoc Pro
              </span>
              <h1 className="text-lg font-bold text-slate-900">{title}</h1>
            </div>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-3">
            {actions}
            {userEmail && (
              <span className="hidden text-xs text-slate-600 sm:inline">{userEmail}</span>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Déconnexion
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
