import { z } from 'zod';

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Nom trop court').max(120),
  slug: z.string().trim().min(2).max(120).optional(),
});

export const redeemCodeSchema = z.object({
  code: z.string().trim().min(3, 'Code requis').max(64),
  organizationId: z.string().uuid().optional(),
});

export const createFolderSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().trim().min(1, 'Nom du dossier requis').max(120),
  parentId: z.string().uuid().nullable().optional(),
});

export const createDocumentSchema = z.object({
  organizationId: z.string().uuid(),
  folderId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1, 'Titre requis').max(200),
  category: z.string().trim().min(1).max(80).default('general'),
  storagePath: z.string().trim().nullable().optional(),
  fileName: z.string().trim().nullable().optional(),
  mimeType: z.string().trim().nullable().optional(),
  fileSize: z.number().int().nonnegative().nullable().optional(),
  status: z.string().trim().default('actif'),
  expiresAt: z.string().trim().nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const createChecklistItemSchema = z.object({
  organizationId: z.string().uuid(),
  documentId: z.string().uuid().nullable().optional(),
  label: z.string().trim().min(1, 'Libellé requis').max(240),
  dueDate: z.string().trim().nullable().optional(),
});

export const toggleChecklistItemSchema = z.object({
  id: z.string().uuid(),
  isCompleted: z.boolean(),
});

export type OrganizationRow = {
  id: string;
  name: string;
  slug: string | null;
  owner_id: string | null;
  created_at: string;
};

export type FolderRow = {
  id: string;
  organization_id: string;
  name: string;
  parent_id: string | null;
  created_by: string | null;
  created_at: string;
};

export type DocumentRow = {
  id: string;
  organization_id: string;
  folder_id: string | null;
  title: string;
  category: string;
  storage_path: string | null;
  file_name: string | null;
  mime_type: string | null;
  file_size: number | null;
  status: string;
  expires_at: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ChecklistRow = {
  id: string;
  organization_id: string;
  document_id: string | null;
  label: string;
  is_completed: boolean;
  due_date: string | null;
  created_by: string | null;
  created_at: string;
};
