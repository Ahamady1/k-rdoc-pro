import { supabase, requireSession } from './supabase';
import {
  createChecklistItemSchema,
  createDocumentSchema,
  createFolderSchema,
  createOrganizationSchema,
  redeemCodeSchema,
  toggleChecklistItemSchema,
  type ChecklistRow,
  type DocumentRow,
  type FolderRow,
  type OrganizationRow,
} from './schemas';

export async function getCurrentUser() {
  const session = await requireSession();
  return session?.user ?? null;
}

export async function listUserOrganizations(): Promise<OrganizationRow[]> {
  const session = await requireSession();
  if (!session?.user) return [];

  const { data: memberships, error: memError } = await supabase
    .from('organization_members')
    .select('organization_id')
    .eq('user_id', session.user.id);

  if (memError) throw new Error(memError.message);

  const orgIds = (memberships ?? []).map((m) => m.organization_id);
  if (orgIds.length === 0) return [];

  const { data: orgs, error: orgError } = await supabase
    .from('organizations')
    .select('*')
    .in('id', orgIds)
    .order('created_at', { ascending: false });

  if (orgError) throw new Error(orgError.message);
  return (orgs ?? []) as OrganizationRow[];
}

export async function createOrganization(input: unknown): Promise<OrganizationRow> {
  const session = await requireSession();
  if (!session?.user) throw new Error('Connexion requise.');

  const parsed = createOrganizationSchema.parse(input);
  const slug =
    parsed.slug ||
    `${parsed.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${Math.random().toString(36).slice(2, 6)}`;

  const { data: org, error: orgError } = await supabase
    .from('organizations')
    .insert({
      name: parsed.name,
      slug,
      owner_id: session.user.id,
    })
    .select('*')
    .single();

  if (orgError) throw new Error(orgError.message);

  const { error: memberError } = await supabase.from('organization_members').insert({
    organization_id: org.id,
    user_id: session.user.id,
    role: 'owner',
  });

  if (memberError) throw new Error(memberError.message);
  return org as OrganizationRow;
}

export async function redeemActivationCode(input: unknown) {
  const session = await requireSession();
  if (!session?.user) throw new Error('Connexion requise.');

  const parsed = redeemCodeSchema.parse(input);

  const { data: codeRow, error: findError } = await supabase
    .from('activation_codes')
    .select('*')
    .eq('code', parsed.code)
    .single();

  if (findError || !codeRow) {
    throw new Error('Code d’activation introuvable.');
  }

  if (codeRow.is_used) {
    throw new Error('Ce code d’activation a déjà été utilisé.');
  }

  const targetOrgId = parsed.organizationId ?? codeRow.organization_id ?? null;

  const { data: updated, error: updateError } = await supabase
    .from('activation_codes')
    .update({
      is_used: true,
      used_by: session.user.id,
      used_at: new Date().toISOString(),
      organization_id: targetOrgId,
    })
    .eq('id', codeRow.id)
    .select('*')
    .single();

  if (updateError) throw new Error(updateError.message);

  if (targetOrgId) {
    await supabase.from('organization_members').upsert(
      {
        organization_id: targetOrgId,
        user_id: session.user.id,
        role: 'member',
      },
      { onConflict: 'organization_id,user_id' }
    );
  }

  return updated;
}

export async function loadWorkspaceData(organizationId: string) {
  const session = await requireSession();
  if (!session?.user) {
    return {
      folders: [] as FolderRow[],
      documents: [] as DocumentRow[],
      checklists: [] as ChecklistRow[],
    };
  }

  const [foldersRes, docsRes, checklistsRes] = await Promise.all([
    supabase
      .from('document_folders')
      .select('*')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: true }),
    supabase
      .from('documents')
      .select('*')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false }),
    supabase
      .from('admin_checklists')
      .select('*')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false }),
  ]);

  if (foldersRes.error) throw new Error(foldersRes.error.message);
  if (docsRes.error) throw new Error(docsRes.error.message);
  if (checklistsRes.error) throw new Error(checklistsRes.error.message);

  return {
    folders: (foldersRes.data ?? []) as FolderRow[],
    documents: (docsRes.data ?? []) as DocumentRow[],
    checklists: (checklistsRes.data ?? []) as ChecklistRow[],
  };
}

export async function createFolder(input: unknown): Promise<FolderRow> {
  const session = await requireSession();
  if (!session?.user) throw new Error('Connexion requise.');

  const parsed = createFolderSchema.parse(input);
  const { data, error } = await supabase
    .from('document_folders')
    .insert({
      organization_id: parsed.organizationId,
      name: parsed.name,
      parent_id: parsed.parentId ?? null,
      created_by: session.user.id,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as FolderRow;
}

export async function uploadVaultFile(organizationId: string, file: File) {
  const session = await requireSession();
  if (!session?.user) throw new Error('Connexion requise.');

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${organizationId}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage
    .from('vault-documents')
    .upload(storagePath, file, { upsert: false });

  if (error) throw new Error(error.message);

  return {
    storagePath,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    fileSize: file.size,
  };
}

export async function getSignedDocumentUrl(storagePath: string): Promise<string> {
  await requireSession();
  const { data, error } = await supabase.storage
    .from('vault-documents')
    .createSignedUrl(storagePath, 60);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Impossible de générer le lien du fichier.');
  }
  return data.signedUrl;
}

export async function createDocument(input: unknown): Promise<DocumentRow> {
  const session = await requireSession();
  if (!session?.user) throw new Error('Connexion requise.');

  const parsed = createDocumentSchema.parse(input);
  const { data, error } = await supabase
    .from('documents')
    .insert({
      organization_id: parsed.organizationId,
      folder_id: parsed.folderId ?? null,
      title: parsed.title,
      category: parsed.category,
      storage_path: parsed.storagePath ?? null,
      file_name: parsed.fileName ?? null,
      mime_type: parsed.mimeType ?? null,
      file_size: parsed.fileSize ?? null,
      status: parsed.status,
      expires_at: parsed.expiresAt || null,
      notes: parsed.notes || null,
      created_by: session.user.id,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as DocumentRow;
}

export async function createChecklistItem(input: unknown): Promise<ChecklistRow> {
  const session = await requireSession();
  if (!session?.user) throw new Error('Connexion requise.');

  const parsed = createChecklistItemSchema.parse(input);
  const { data, error } = await supabase
    .from('admin_checklists')
    .insert({
      organization_id: parsed.organizationId,
      document_id: parsed.documentId ?? null,
      label: parsed.label,
      due_date: parsed.dueDate || null,
      is_completed: false,
      created_by: session.user.id,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as ChecklistRow;
}

export async function toggleChecklistItem(input: unknown): Promise<ChecklistRow> {
  await requireSession();
  const parsed = toggleChecklistItemSchema.parse(input);

  const { data, error } = await supabase
    .from('admin_checklists')
    .update({ is_completed: parsed.isCompleted })
    .eq('id', parsed.id)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as ChecklistRow;
}
