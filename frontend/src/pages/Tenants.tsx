import { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, Pencil, Plus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { apiRequest } from '@/utils/api';
import type { TenantItem } from '@/types';
import { formatDateBR } from '@/utils/belt';

export function Tenants() {
  const [tenants, setTenants] = useState<TenantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { role, tenant, refreshTenants } = useAuth();
  const canManage = role === 'SUPER_ADMIN';
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<TenantItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function openForm(item: TenantItem | null) {
    setEditing(item);
    setError('');
    dialog.current?.querySelector('form')?.reset();
    dialog.current?.showModal();
  }

  async function saveTenant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage || saving) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name')).trim();
    const slug = String(form.get('slug')).trim();
    if (name.length < 2) return setError('Informe um nome com pelo menos 2 caracteres.');
    if ((editing || slug) && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return setError('Use letras minúsculas sem acentos, números e hífens entre palavras.');
    }
    setSaving(true);
    setError('');
    try {
      const { tenant: saved } = await apiRequest<{ tenant: TenantItem }>(
        editing ? `/api/tenants/${editing.id}` : '/api/tenants',
        {
          method: editing ? 'PATCH' : 'POST',
          body: JSON.stringify({
            name,
            slug: slug || undefined,
            isActive: editing && editing.id !== tenant?.id ? form.has('isActive') : undefined,
          }),
        }
      );
      setTenants((items) => editing
        ? items.map((item) => item.id === saved.id ? saved : item)
        : [...items, saved]
      );
      dialog.current?.close();
      toast.success(editing ? 'Unidade atualizada.' : 'Unidade cadastrada.');
      await refreshTenants().catch(() => {
        toast.warning('Unidade salva. Recarregue a página para atualizar o seletor de unidades.');
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar a unidade.');
    } finally {
      setSaving(false);
    }
  }

  const loadTenants = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ tenants: TenantItem[] }>('/api/tenants');
      setTenants(data.tenants);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar unidades.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTenants();
  }, [loadTenants]);

  return (
    <Layout title="Unidades" subtitle="Academias e filiais cadastradas na plataforma">
      {canManage && (
        <div className="mb-4 flex justify-end">
          <button
            type="button"
            disabled={loading || saving}
            onClick={() => openForm(null)}
            className="flex items-center gap-2 rounded-xl bg-kp-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Nova unidade
          </button>
          <dialog
            ref={dialog}
            aria-labelledby="tenant-title"
            onCancel={(event) => { if (saving) event.preventDefault(); }}
            className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-6 shadow-xl backdrop:bg-black/50"
          >
            <form key={editing?.id ?? 'new'} onSubmit={saveTenant} className="space-y-4 text-sm text-slate-900">
              <h2 id="tenant-title" className="text-lg font-bold">
                {editing ? 'Editar unidade' : 'Nova unidade'}
              </h2>
              <label className="block font-medium">
                Nome da unidade
                <input
                  name="name"
                  required
                  defaultValue={editing?.name}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </label>
              <label className="block font-medium">
                Identificador da unidade{!editing && ' (opcional)'}
                <input
                  name="slug"
                  required={!!editing}
                  defaultValue={editing?.slug}
                  placeholder="ex.: centro-sul"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </label>
              <p className="text-xs text-slate-500">
                {editing ? 'Alterar o identificador muda o endereço de acesso da unidade.' : 'Deixe em branco para gerar o identificador a partir do nome.'}
              </p>
              {editing && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="isActive" defaultChecked={editing.isActive} disabled={editing.id === tenant?.id} />
                  Unidade ativa{editing.id === tenant?.id && ' (em uso nesta sessão)'}
                </label>
              )}
              {error && <p role="alert" className="text-red-700">{error}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" disabled={saving} onClick={() => dialog.current?.close()} className="px-3 py-2">
                  Cancelar
                </button>
                <button disabled={saving} className="rounded-xl bg-kp-black px-4 py-2 font-semibold text-white disabled:opacity-50">
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </dialog>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          <p className="text-sm text-slate-500">Carregando unidades...</p>
        ) : tenants.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhuma unidade encontrada.</p>
        ) : (
          tenants.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-kp-black text-white">
                  <Building2 className="h-5 w-5" />
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    item.isActive
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-slate-600'
                  }`}
                >
                  {item.isActive ? 'Ativa' : 'Inativa'}
                </span>
              </div>

              <h3 className="mt-4 text-base font-bold text-slate-900">{item.name}</h3>
              <p className="mt-0.5 font-mono text-xs text-slate-400">{item.slug}</p>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs">
                <div>
                  <p className="text-slate-500">Atletas</p>
                  <p className="text-lg font-bold text-slate-900">{item.athletesCount}</p>
                </div>
                <div>
                  <p className="text-slate-500">Usuários</p>
                  <p className="text-lg font-bold text-slate-900">{item.usersCount}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-[11px] text-slate-400">
                  Criada em {formatDateBR(item.createdAt)}
                </p>
                {canManage && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => openForm(item)}
                    className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold hover:bg-slate-100"
                  >
                    <Pencil className="h-4 w-4" /> Editar
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </Layout>
  );
}
