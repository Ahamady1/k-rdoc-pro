import React, { useState } from 'react';
import { createDocument, uploadVaultFile } from '../lib/kerdoc-api';
import type { DocumentRow, FolderRow } from '../lib/schemas';

interface AddDocumentDialogProps {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  folders: FolderRow[];
  defaultFolderId?: string | null;
  onCreated: (doc: DocumentRow) => void;
}

export function AddDocumentDialog({
  open,
  onClose,
  organizationId,
  folders,
  defaultFolderId = null,
  onCreated,
}: AddDocumentDialogProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('administratif');
  const [folderId, setFolderId] = useState<string>(defaultFolderId ?? '');
  const [expiresAt, setExpiresAt] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      let uploadedMeta: {
        storagePath: string;
        fileName: string;
        mimeType: string;
        fileSize: number;
      } | null = null;

      if (file) {
        uploadedMeta = await uploadVaultFile(organizationId, file);
      }

      const created = await createDocument({
        organizationId,
        folderId: folderId || null,
        title: title.trim() || file?.name || 'Document sans titre',
        category,
        storagePath: uploadedMeta?.storagePath ?? null,
        fileName: uploadedMeta?.fileName ?? null,
        mimeType: uploadedMeta?.mimeType ?? null,
        fileSize: uploadedMeta?.fileSize ?? null,
        status: 'actif',
        expiresAt: expiresAt || null,
        notes: notes || null,
      });

      onCreated(created);
      setTitle('');
      setNotes('');
      setExpiresAt('');
      setFile(null);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’ajout.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Ajouter un document</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            Fermer
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorMsg}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Titre</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. Certificat ONISPA, Facture 055/2026..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Catégorie</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="administratif">Administratif</option>
                <option value="douane_import">Douane / Import</option>
                <option value="juridique">Juridique</option>
                <option value="comptabilite">Comptabilité</option>
                <option value="general">Général</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Dossier</label>
              <select
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Racine (sans dossier)</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Date d’échéance (optionnel)
              </label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Fichier (PDF / image)
              </label>
              <input
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="w-full text-xs text-slate-600"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Références, observations..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
