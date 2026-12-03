import React, { useEffect, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { supabase } from '../lib/supabase';
import {
  createChecklistItem,
  createFolder,
  createOrganization,
  getSignedDocumentUrl,
  listUserOrganizations,
  loadWorkspaceData,
  redeemActivationCode,
  toggleChecklistItem,
} from '../lib/kerdoc-api';
import { AppShell } from '../components/app-shell';
import { AddDocumentDialog } from '../components/add-document-dialog';
import type {
  ChecklistRow,
  DocumentRow,
  FolderRow,
  OrganizationRow,
} from '../lib/schemas';

export const Route = createFileRoute('/espace')({
  component: EspacePage,
});

function EspacePage() {
  const [authReady, setAuthReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [orgs, setOrgs] = useState<OrganizationRow[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [newOrgName, setNewOrgName] = useState('');
  const [codeInput, setCodeInput] = useState('');

  const [folders, setFolders] = useState<FolderRow[]>([]);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [checklists, setChecklists] = useState<ChecklistRow[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [newTaskLabel, setNewTaskLabel] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      setUserId(data.session?.user?.id ?? null);
      setUserEmail(data.session?.user?.email ?? null);
      setAuthReady(true);
    }

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUserId(session?.user?.id ?? null);
      setUserEmail(session?.user?.email ?? null);
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setOrgs([]);
      setSelectedOrgId('');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setWorkspaceError(null);
        const list = await listUserOrganizations();
        if (cancelled) return;
        setOrgs(list);
        if (list.length > 0 && !selectedOrgId) {
          setSelectedOrgId(list[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          setWorkspaceError(err instanceof Error ? err.message : 'Erreur de chargement.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId || !selectedOrgId) return;

    let cancelled = false;
    (async () => {
      try {
        setWorkspaceError(null);
        const data = await loadWorkspaceData(selectedOrgId);
        if (cancelled) return;
        setFolders(data.folders);
        setDocuments(data.documents);
        setChecklists(data.checklists);
      } catch (err) {
        if (!cancelled) {
          setWorkspaceError(err instanceof Error ? err.message : 'Erreur workspace.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, selectedOrgId]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (authMode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setStatusMessage('Compte créé. Vérifiez votre boîte mail si la confirmation est active.');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Échec d’authentification.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setFolders([]);
    setDocuments([]);
    setChecklists([]);
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    setWorkspaceError(null);
    try {
      const created = await createOrganization({ name: newOrgName.trim() });
      setOrgs((prev) => [created, ...prev]);
      setSelectedOrgId(created.id);
      setNewOrgName('');
      setStatusMessage(`Espace « ${created.name} » créé.`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Erreur création espace.');
    }
  }

  async function handleRedeemCode(e: React.FormEvent) {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setWorkspaceError(null);
    try {
      await redeemActivationCode({
        code: codeInput.trim(),
        organizationId: selectedOrgId || undefined,
      });
      setCodeInput('');
      setStatusMessage('Code d’activation validé.');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Code invalide.');
    }
  }

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrgId || !newFolderName.trim()) return;
    try {
      const folder = await createFolder({
        organizationId: selectedOrgId,
        name: newFolderName.trim(),
        parentId: activeFolderId,
      });
      setFolders((prev) => [...prev, folder]);
      setNewFolderName('');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Erreur création dossier.');
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrgId || !newTaskLabel.trim()) return;
    try {
      const item = await createChecklistItem({
        organizationId: selectedOrgId,
        label: newTaskLabel.trim(),
      });
      setChecklists((prev) => [item, ...prev]);
      setNewTaskLabel('');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Erreur ajout tâche.');
    }
  }

  async function handleToggleTask(item: ChecklistRow) {
    try {
      const updated = await toggleChecklistItem({
        id: item.id,
        isCompleted: !item.is_completed,
      });
      setChecklists((prev) => prev.map((c) => (c.id === item.id ? updated : c)));
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Erreur mise à jour.');
    }
  }

  async function handleOpenFile(doc: DocumentRow) {
    if (!doc.storage_path) return;
    try {
      const url = await getSignedDocumentUrl(doc.storage_path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Impossible d’ouvrir le fichier.');
    }
  }

  if (!authReady) {
    return (
      <AppShell title="Chargement..." subtitle="Vérification de la session">
        <div className="rounded-xl bg-white p-6 text-sm text-slate-600 shadow-sm">
          Chargement de KërDoc Pro...
        </div>
      </AppShell>
    );
  }

  if (!userId) {
    return (
      <AppShell title="Connexion" subtitle="Accédez à votre espace KërDoc Pro">
        <div className="mx-auto max-w-md rounded-xl bg-white p-6 shadow-sm">
          <div className="mb-4 flex gap-2">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`flex-1 rounded-lg py-2 text-sm font-medium ${
                authMode === 'login' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('signup')}
              className={`flex-1 rounded-lg py-2 text-sm font-medium ${
                authMode === 'signup' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Inscription
            </button>
          </div>

          {authError && (
            <div className="mb-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">{authError}</div>
          )}
          {statusMessage && (
            <div className="mb-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">
              {statusMessage}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Adresse e-mail"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mot de passe"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-lg bg-slate-900 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {authLoading
                ? 'Patientez...'
                : authMode === 'login'
                  ? 'Se connecter'
                  : 'Créer un compte'}
            </button>
          </form>
        </div>
      </AppShell>
    );
  }

  const visibleDocs = activeFolderId
    ? documents.filter((d) => d.folder_id === activeFolderId)
    : documents;

  return (
    <AppShell
      title="Espace de travail"
      subtitle="Gestion documentaire, dossiers et checklists"
      userEmail={userEmail}
      onSignOut={handleSignOut}
      actions={
        selectedOrgId ? (
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            + Nouveau document
          </button>
        ) : null
      }
    >
      {workspaceError && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{workspaceError}</div>
      )}
      {statusMessage && (
        <div className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          {statusMessage}
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Organisation active
          </label>
          {orgs.length > 0 ? (
            <select
              value={selectedOrgId}
              onChange={(e) => {
                setSelectedOrgId(e.target.value);
                setActiveFolderId(null);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          ) : (
            <p className="text-xs text-slate-500">Aucune organisation pour l’instant.</p>
          )}
        </div>

        <form onSubmit={handleCreateOrg} className="rounded-xl bg-white p-4 shadow-sm">
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Nouvelle organisation
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="Nom de l’organisation"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
            >
              Créer
            </button>
          </div>
        </form>

        <form onSubmit={handleRedeemCode} className="rounded-xl bg-white p-4 shadow-sm">
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Code d’activation
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Ex. KERDOC-2026"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Activer
            </button>
          </div>
        </form>
      </div>

      {selectedOrgId && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold text-slate-800">Dossiers</h2>
            <form onSubmit={handleCreateFolder} className="mb-3 flex gap-2">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Nouveau dossier"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
              >
                +
              </button>
            </form>

            <ul className="space-y-1 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveFolderId(null)}
                  className={`w-full rounded-lg px-3 py-1.5 text-left text-xs ${
                    activeFolderId === null
                      ? 'bg-slate-900 font-medium text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Tous les documents ({documents.length})
                </button>
              </li>
              {folders.map((folder) => (
                <li key={folder.id}>
                  <button
                    type="button"
                    onClick={() => setActiveFolderId(folder.id)}
                    className={`w-full rounded-lg px-3 py-1.5 text-left text-xs ${
                      activeFolderId === folder.id
                        ? 'bg-slate-900 font-medium text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {folder.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl bg-white p-4 shadow-sm lg:col-span-2">
            <h2 className="mb-3 text-sm font-semibold text-slate-800">
              Documents ({visibleDocs.length})
            </h2>
            {visibleDocs.length === 0 ? (
              <p className="text-xs text-slate-500">Aucun document enregistré dans cette vue.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {visibleDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{doc.title}</p>
                      <p className="text-xs text-slate-500">
                        Catégorie : {doc.category}
                        {doc.expires_at ? ` • Échéance : ${doc.expires_at}` : ''}
                      </p>
                    </div>
                    {doc.storage_path && (
                      <button
                        type="button"
                        onClick={() => handleOpenFile(doc)}
                        className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Ouvrir fichier
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white p-4 shadow-sm lg:col-span-3">
            <h2 className="mb-3 text-sm font-semibold text-slate-800">Checklist administrative</h2>
            <form onSubmit={handleCreateTask} className="mb-3 flex gap-2">
              <input
                type="text"
                value={newTaskLabel}
                onChange={(e) => setNewTaskLabel(e.target.value)}
                placeholder="Ajouter une étape ou formalité..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white"
              >
                Ajouter
              </button>
            </form>

            <ul className="space-y-2">
              {checklists.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm"
                >
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={item.is_completed}
                      onChange={() => handleToggleTask(item)}
                    />
                    <span className={item.is_completed ? 'line-through text-slate-400' : ''}>
                      {item.label}
                    </span>
                  </label>
                  {item.due_date && (
                    <span className="text-xs text-slate-500">{item.due_date}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {selectedOrgId && (
        <AddDocumentDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          organizationId={selectedOrgId}
          folders={folders}
          defaultFolderId={activeFolderId}
          onCreated={(doc) => setDocuments((prev) => [doc, ...prev])}
        />
      )}
    </AppShell>
  );
}
