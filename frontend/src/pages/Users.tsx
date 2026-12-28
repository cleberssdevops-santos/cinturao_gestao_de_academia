import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Pencil, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/utils/api';
import type { Role, TenantItem, UserItem } from '@/types';
import { formatDateBR, ROLE_LABELS } from '@/utils/belt';

const userFormSchema = z.object({
  name: z.string().trim().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().trim().email('Informe um e-mail válido'),
  password: z
    .string()
    .min(6, 'Senha deve ter pelo menos 6 caracteres')
    .optional()
    .or(z.literal('')),
  role: z.enum(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER', 'USER']),
  tenantId: z.string().optional(),
  isActive: z.boolean(),
});

type UserFormValues = z.infer<typeof userFormSchema>;

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10 disabled:cursor-not-allowed disabled:opacity-60';
const labelClass = 'mb-1 block text-xs font-semibold text-slate-700';

export function Users() {
  const { user: currentUser, tenant, hasRole } = useAuth();
  const isSuperAdmin = hasRole(['SUPER_ADMIN']);
  const canEditUsers = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN']);

  const [users, setUsers] = useState<UserItem[]>([]);
  const [tenants, setTenants] = useState<TenantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isEditing = Boolean(editingUser);
  const isEditingSelf = Boolean(editingUser && currentUser && editingUser.id === currentUser.id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: 'MANAGER',
      tenantId: '',
      isActive: true,
    },
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ users: UserItem[] }>('/api/users');
      setUsers(data.users);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar usuários.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers, tenant?.id]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    apiRequest<{ tenants: TenantItem[] }>('/api/tenants')
      .then((data) => setTenants(data.tenants.filter((t) => t.isActive)))
      .catch(() => {});
  }, [isSuperAdmin]);

  const handleOpenCreateModal = () => {
    setEditingUser(null);
    reset({
      name: '',
      email: '',
      password: '',
      role: 'MANAGER',
      tenantId: tenant?.id || tenants[0]?.id || '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const handleOpenEditModal = (item: UserItem) => {
    setEditingUser(item);
    reset({
      name: item.name,
      email: item.email,
      password: '',
      role: item.role,
      tenantId: tenant?.id || '',
      isActive: item.isActive,
    });
    setModalOpen(true);
  };

  const handleFormSubmit = async (values: UserFormValues) => {
    try {
      if (editingUser) {
        const payload: {
          name: string;
          role?: Role;
          isActive?: boolean;
          password?: string;
        } = {
          name: values.name,
        };
        if (!isEditingSelf) {
          payload.role = values.role;
          payload.isActive = values.isActive;
        }
        if (values.password && values.password.trim().length > 0) {
          payload.password = values.password.trim();
        }
        await apiRequest(`/api/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Usuário atualizado com sucesso.');
      } else {
        const response = await apiRequest<{ message?: string }>('/api/users', {
          method: 'POST',
          body: JSON.stringify({
            name: values.name,
            email: values.email,
            password: values.password,
            role: values.role,
            ...(values.tenantId ? { tenantId: values.tenantId } : {}),
          }),
        });
        toast.success(response.message || 'Usuário adicionado com sucesso.');
      }
      setModalOpen(false);
      await loadUsers();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Erro ao salvar dados do usuário.'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    setIsDeleting(true);
    try {
      await apiRequest(`/api/users/${deletingUser.id}`, { method: 'DELETE' });
      toast.success(`Usuário ${deletingUser.name} removido.`);
      setDeletingUser(null);
      await loadUsers();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao excluir usuário.');
    } finally {
      setIsDeleting(false);
    }
  };

  const availableRoles: Role[] = isSuperAdmin
    ? ['USER', 'MANAGER', 'TENANT_ADMIN', 'SUPER_ADMIN']
    : ['USER', 'MANAGER', 'TENANT_ADMIN'];

  const showActionsColumn = canEditUsers || isSuperAdmin;

  return (
    <Layout
      title="Usuários"
      subtitle={`Equipe administrativa vinculada à unidade ${tenant?.name || ''}`}
    >
      <div className="space-y-5">
        {isSuperAdmin && (
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <p className="text-xs text-slate-500">
              Você pode adicionar, editar e excluir somente os usuários adicionados por você.
            </p>
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-kp-red px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-kp-red/25 transition-colors hover:bg-kp-red-dark"
            >
              <Plus className="h-4 w-4" />
              Novo usuário
            </button>
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Usuário</th>
                  <th className="px-5 py-3.5">Permissão</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Adicionado por</th>
                  <th className="px-5 py-3.5">Vínculo</th>
                  {showActionsColumn && <th className="px-5 py-3.5 text-right">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={showActionsColumn ? 6 : 5}
                      className="px-5 py-10 text-center text-slate-500"
                    >
                      Carregando usuários...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td
                      colSpan={showActionsColumn ? 6 : 5}
                      className="px-5 py-10 text-center text-slate-500"
                    >
                      <ShieldCheck className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                      Nenhum usuário encontrado nesta unidade.
                    </td>
                  </tr>
                ) : (
                  users.map((item) => {
                    const canEditItem =
                      isSuperAdmin || (canEditUsers && item.role !== 'SUPER_ADMIN');
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">{item.email}</p>
                        </td>
                        <td className="px-5 py-4">
                          <span className="inline-flex rounded-lg border border-kp-red/20 bg-kp-red/10 px-2.5 py-1 text-xs font-semibold text-kp-red">
                            {ROLE_LABELS[item.role]}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              item.isActive
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.isActive ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-600">
                          {item.createdByName || 'Sistema'}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {formatDateBR(item.joinedAt)}
                        </td>
                        {showActionsColumn && (
                          <td className="px-5 py-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              {canEditItem && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditModal(item)}
                                  className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                  title="Editar usuário"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                              )}
                              {isSuperAdmin && item.canDelete && (
                                <button
                                  type="button"
                                  onClick={() => setDeletingUser(item)}
                                  className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-kp-red"
                                  title="Excluir usuário"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                              {!canEditItem && !(isSuperAdmin && item.canDelete) && (
                                <span className="text-xs text-slate-300">—</span>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create / Edit User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={isSubmitting ? undefined : () => setModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
              <div>
                <h2 className="text-lg font-bold">
                  {isEditing ? 'Editar usuário' : 'Adicionar novo usuário'}
                </h2>
                <p className="text-xs text-neutral-400">
                  {isEditing
                    ? `Unidade: ${tenant?.name}`
                    : `Vincular à unidade ${tenant?.name}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={isSubmitting}
                className="rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Fechar modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit(handleFormSubmit)}
              className="space-y-4 px-6 py-5"
              noValidate
            >
              <div>
                <label className={labelClass} htmlFor="userName">
                  Nome completo *
                </label>
                <input
                  id="userName"
                  type="text"
                  placeholder="Ex.: Maria Souza"
                  {...register('name')}
                  className={inputClass}
                />
                {errors.name && (
                  <p className="mt-1 text-xs font-medium text-kp-red">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass} htmlFor="userEmail">
                  E-mail *
                </label>
                <input
                  id="userEmail"
                  type="email"
                  disabled={isEditing}
                  placeholder="maria@keybjj.com.br"
                  {...register('email')}
                  className={inputClass}
                />
                {errors.email && (
                  <p className="mt-1 text-xs font-medium text-kp-red">
                    {errors.email.message}
                  </p>
                )}
              </div>

              {!isEditing && isSuperAdmin && tenants.length > 0 && (
                <div>
                  <label className={labelClass} htmlFor="userTenant">
                    Unidade alocada *
                  </label>
                  <select id="userTenant" {...register('tenantId')} className={inputClass}>
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="userPassword">
                    {isEditing ? 'Nova senha (opcional)' : 'Senha (mín. 6 caracteres)'}
                  </label>
                  <input
                    id="userPassword"
                    type="password"
                    placeholder={
                      isEditing ? 'Deixe em branco p/ manter' : 'Opcional se já existir'
                    }
                    {...register('password')}
                    className={inputClass}
                  />
                  {errors.password && (
                    <p className="mt-1 text-xs font-medium text-kp-red">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className={labelClass} htmlFor="userRole">
                    Permissão *
                  </label>
                  <select
                    id="userRole"
                    disabled={isEditingSelf}
                    {...register('role')}
                    className={inputClass}
                  >
                    {availableRoles.map((roleOption) => (
                      <option key={roleOption} value={roleOption}>
                        {ROLE_LABELS[roleOption]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isEditing && (
                <div className="pt-1">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      disabled={isEditingSelf}
                      {...register('isActive')}
                      className="h-4 w-4 rounded border-slate-300 text-kp-red focus:ring-kp-red disabled:cursor-not-allowed disabled:opacity-60"
                    />
                    Usuário ativo
                  </label>
                  {isEditingSelf && (
                    <p className="mt-1 text-[11px] text-slate-400">
                      Você não pode desativar ou alterar a permissão da sua própria conta.
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={isSubmitting}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-kp-red-dark disabled:opacity-60"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isEditing ? 'Salvar alterações' : 'Adicionar usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingUser)}
        title="Excluir usuário?"
        description={`Tem certeza que deseja remover "${deletingUser?.name}" desta unidade?`}
        confirmLabel="Excluir usuário"
        cancelLabel="Cancelar"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingUser(null)}
      />
    </Layout>
  );
}
