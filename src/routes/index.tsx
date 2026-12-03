import React from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { AppShell } from '../components/app-shell';

export const Route = createFileRoute('/')({
  component: HomePage,
});

function HomePage() {
  return (
    <AppShell
      title="Bienvenue sur KërDoc Pro"
      subtitle="Centralisez vos dossiers, documents administratifs et checklists"
    >
      <div className="rounded-2xl bg-white p-8 shadow-sm">
        <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
          Gestion documentaire & conformité
        </span>
        <h2 className="mt-4 text-2xl font-bold text-slate-900">
          Votre espace professionnel KërDoc Pro
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Organisez vos dossiers, stockez vos pièces justificatives dans un coffre sécurisé et suivez vos tâches administratives depuis un espace dédié.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/espace"
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            Accéder à /espace
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
