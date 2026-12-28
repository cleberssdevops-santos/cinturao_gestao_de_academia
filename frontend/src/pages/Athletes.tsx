import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  GitMerge,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { BeltBadge } from '@/components/ui/BeltBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { AthleteModal, type AthleteFormValues } from '@/components/athletes/AthleteModal';
import { ImportAthletesModal } from '@/components/athletes/ImportAthletesModal';
import { AthleteCardModal } from '@/components/athletes/AthleteCardModal';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, downloadFile } from '@/utils/api';
import type {
  ArchivedAthletesResponse,
  Athlete,
  AthletesListResponse,
  AthleteStatus,
  Belt,
  DuplicateGroup,
  MedicalStatus,
} from '@/types';
import { BELT_CONFIG, BELT_ORDER, formatDateBR, STATUS_CONFIG } from '@/utils/belt';

type Tab = 'list' | 'archived' | 'duplicates';

const MEDICAL_STATUS_UI: Record<MedicalStatus, { label: string; className: string }> = {
  OK: { label: 'Em dia', className: 'text-emerald-700' },
  EXPIRING: { label: 'Vence em breve', className: 'text-amber-600' },
  EXPIRED: { label: 'Vencido', className: 'text-red-600' },
  PENDING: { label: 'Pendente', className: 'text-amber-600' },
};

const EXIT_REASONS = [
  'Mudou de academia',
  'Falta de tempo',
  'Motivos financeiros',
  'Lesão',
  'Mudou de cidade',
  'Outro',
];

const DUPLICATE_FIELD_LABELS: Record<DuplicateGroup['field'], string> = {
  cpf: 'CPF',
  email: 'E-mail',
  phone: 'Telefone',
};

const FILTERS_KEY = 'kp:athletes:filters';

type SavedFilters = {
  search?: string;
  belt?: Belt | '';
  status?: AthleteStatus | '';
  page?: number;
};

function readSavedFilters(): SavedFilters {
  try {
    return JSON.parse(sessionStorage.getItem(FILTERS_KEY) || '{}') as SavedFilters;
  } catch {
    return {};
  }
}

export function Athletes() {
  const { tenant, hasRole } = useAuth();
  const navigate = useNavigate();
  const canManage = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']);
  const canDelete = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN']);
  const savedFilters = useRef<SavedFilters>(readSavedFilters()).current;

  const [tab, setTab] = useState<Tab>('list');

  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, frozen: 0, inactive: 0 });
  const [page, setPage] = useState(savedFilters.page ?? 1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(savedFilters.search ?? '');
  const [debouncedSearch, setDebouncedSearch] = useState(savedFilters.search ?? '');
  const [beltFilter, setBeltFilter] = useState<Belt | ''>(savedFilters.belt ?? '');
  const [statusFilter, setStatusFilter] = useState<AthleteStatus | ''>(savedFilters.status ?? '');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAthlete, setEditingAthlete] = useState<Athlete | null>(null);
  const [deletingAthlete, setDeletingAthlete] = useState<Athlete | null>(null);
  const [exitReason, setExitReason] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [cardAthlete, setCardAthlete] = useState<Athlete | null>(null);

  // Lixeira
  const [archived, setArchived] = useState<Athlete[]>([]);
  const [archivedLoading, setArchivedLoading] = useState(false);
  const [archivedSearch, setArchivedSearch] = useState('');
  const [archivedPage, setArchivedPage] = useState(1);
  const [archivedTotalPages, setArchivedTotalPages] = useState(1);
  const [archivedTotal, setArchivedTotal] = useState(0);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  // Duplicados
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [duplicatesLoading, setDuplicatesLoading] = useState(false);
  const [mergeTarget, setMergeTarget] = useState<{
    primary: Athlete;
    secondaries: Athlete[];
  } | null>(null);
  const [isMerging, setIsMerging] = useState(false);

  const firstDebounce = useRef(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      if (firstDebounce.current) {
        firstDebounce.current = false;
        return;
      }
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        FILTERS_KEY,
        JSON.stringify({ search, belt: beltFilter, status: statusFilter, page })
      );
    } catch {
      // armazenamento indisponível: filtros seguem apenas em memória
    }
  }, [search, beltFilter, statusFilter, page]);

  const fetchAthletes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '15',
      });
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (beltFilter) params.set('belt', beltFilter);
      if (statusFilter) params.set('status', statusFilter);

      const data = await apiRequest<AthletesListResponse>(
        `/api/athletes?${params.toString()}`
      );
      setAthletes(data.athletes);
      setSummary({
        total: data.summary.total,
        active: data.summary.active,
        frozen: data.summary.frozen,
        inactive: data.summary.inactive,
      });
      setTotalPages(data.pagination.totalPages);
      setTotal(data.pagination.total);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Erro ao carregar lista de atletas.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, beltFilter, statusFilter]);

  useEffect(() => {
    fetchAthletes();
  }, [fetchAthletes, tenant?.id]);

  const fetchArchived = useCallback(async () => {
    setArchivedLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(archivedPage),
        pageSize: '15',
      });
      if (archivedSearch.trim()) params.set('search', archivedSearch.trim());
      const data = await apiRequest<ArchivedAthletesResponse>(
        `/api/athletes/archived?${params.toString()}`
      );
      setArchived(data.athletes);
      setArchivedTotalPages(data.pagination.totalPages);
      setArchivedTotal(data.pagination.total);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao carregar arquivados.');
    } finally {
      setArchivedLoading(false);
    }
  }, [archivedPage, archivedSearch]);

  useEffect(() => {
    if (tab !== 'archived') return;
    const timer = setTimeout(() => fetchArchived(), 250);
    return () => clearTimeout(timer);
  }, [tab, fetchArchived]);

  const fetchDuplicates = useCallback(async () => {
    setDuplicatesLoading(true);
    try {
      const data = await apiRequest<{ groups: DuplicateGroup[] }>('/api/athletes/duplicates');
      setDuplicateGroups(data.groups);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao procurar duplicados.');
    } finally {
      setDuplicatesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab !== 'duplicates') return;
    fetchDuplicates();
  }, [tab, fetchDuplicates]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (beltFilter) params.set('belt', beltFilter);
      if (statusFilter) params.set('status', statusFilter);
      const query = params.toString();
      await downloadFile(`/api/athletes/export${query ? `?${query}` : ''}`, 'atletas.csv');
      toast.success('Exportação CSV gerada.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao exportar atletas.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCreateClick = () => {
    setEditingAthlete(null);
    setModalOpen(true);
  };

  const handleEditClick = (athlete: Athlete) => {
    setEditingAthlete(athlete);
    setModalOpen(true);
  };

  const handleFormSubmit = async (values: AthleteFormValues) => {
    try {
      const { photoUrl, ...rest } = values;
      const photoIsDataUrl = typeof photoUrl === 'string' && photoUrl.startsWith('data:');
      const photoRemoved = !photoUrl && Boolean(editingAthlete?.photoUrl);
      const payload = { ...rest, photoUrl: photoIsDataUrl ? undefined : photoUrl };

      let athleteId = editingAthlete?.id;

      if (editingAthlete) {
        await apiRequest(`/api/athletes/${editingAthlete.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        const created = await apiRequest<{ athlete: Athlete }>('/api/athletes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        athleteId = created.athlete.id;
      }

      if (athleteId && photoIsDataUrl && photoUrl) {
        await apiRequest(`/api/athletes/${athleteId}/photo`, {
          method: 'POST',
          body: JSON.stringify({ dataUrl: photoUrl }),
        });
      } else if (athleteId && photoRemoved) {
        await apiRequest(`/api/athletes/${athleteId}/photo`, { method: 'DELETE' });
      }

      toast.success(
        editingAthlete ? 'Atleta atualizado com sucesso.' : 'Atleta cadastrado com sucesso.'
      );
      setModalOpen(false);
      await fetchAthletes();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Erro ao salvar dados do atleta.'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingAthlete) return;
    setIsDeleting(true);
    try {
      await apiRequest(`/api/athletes/${deletingAthlete.id}`, {
        method: 'DELETE',
        body: JSON.stringify({ exitReason: exitReason || undefined }),
      });
      toast.success(`Atleta ${deletingAthlete.fullName} arquivado.`);
      setDeletingAthlete(null);
      setExitReason('');
      await fetchAthletes();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao remover atleta.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRestore = async (athlete: Athlete) => {
    setRestoringId(athlete.id);
    try {
      await apiRequest(`/api/athletes/${athlete.id}/restore`, { method: 'POST' });
      toast.success(`${athlete.fullName} restaurado para a lista de atletas.`);
      await Promise.all([fetchArchived(), fetchAthletes()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao restaurar atleta.');
    } finally {
      setRestoringId(null);
    }
  };

  const handleConfirmMerge = async () => {
    if (!mergeTarget) return;
    setIsMerging(true);
    try {
      for (const secondary of mergeTarget.secondaries) {
        await apiRequest('/api/athletes/merge', {
          method: 'POST',
          body: JSON.stringify({
            primaryId: mergeTarget.primary.id,
            secondaryId: secondary.id,
          }),
        });
      }
      toast.success('Cadastros mesclados com sucesso.');
      setMergeTarget(null);
      await Promise.all([fetchDuplicates(), fetchAthletes()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao mesclar cadastros.');
    } finally {
      setIsMerging(false);
    }
  };

  return (
    <Layout
      title="Atletas"
      subtitle={`Cadastro e graduação de alunos · ${tenant?.name || ''}`}
    >
      <div className="space-y-6">
        {/* Abas */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'list', label: 'Atletas', icon: Users },
              { id: 'archived', label: 'Arquivados', icon: ArchiveRestore },
              { id: 'duplicates', label: 'Possíveis duplicados', icon: Copy },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? 'border-kp-red bg-kp-red text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'list' && (
          <>
            {/* Top Action + KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Total
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">{summary.total}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
                  Ativos
                </p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-700">{summary.active}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-600">
                  Trancados
                </p>
                <p className="mt-1 text-2xl font-extrabold text-amber-700">{summary.frozen}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Inativos
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-600">{summary.inactive}</p>
              </div>
              <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-1">
                {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={handleCreateClick}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-kp-red px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-kp-red/25 transition-colors hover:bg-kp-red-dark"
                    >
                      <Plus className="h-4 w-4" />
                      Novo atleta
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportOpen(true)}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      Importar planilha
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Filters */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por nome, apelido, telefone, e-mail ou CPF..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10"
                  />
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <select
                    value={beltFilter}
                    onChange={(e) => {
                      setBeltFilter(e.target.value as Belt | '');
                      setPage(1);
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-kp-red focus:bg-white focus:outline-none"
                    aria-label="Filtrar por faixa"
                  >
                    <option value="">Todas as faixas</option>
                    {BELT_ORDER.map((belt) => (
                      <option key={belt} value={belt}>
                        {BELT_CONFIG[belt].label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value as AthleteStatus | '');
                      setPage(1);
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-kp-red focus:bg-white focus:outline-none"
                    aria-label="Filtrar por status"
                  >
                    <option value="">Todos os status</option>
                    {(['ACTIVE', 'FROZEN', 'INACTIVE'] as const).map((status) => (
                      <option key={status} value={status}>
                        {STATUS_CONFIG[status].label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handleExport}
                    disabled={isExporting}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Download className="h-4 w-4" />
                    {isExporting ? 'Exportando...' : 'Exportar CSV'}
                  </button>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Atleta</th>
                      <th className="px-5 py-3.5">Graduação</th>
                      <th className="px-5 py-3.5">Contato</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Atestado</th>
                      <th className="px-5 py-3.5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                          Carregando atletas...
                        </td>
                      </tr>
                    ) : athletes.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-12 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500">
                            <Users className="h-8 w-8 text-slate-300" />
                            <p className="font-medium text-slate-700">
                              Nenhum atleta encontrado
                            </p>
                            <p className="text-xs text-slate-400">
                              Ajuste os filtros ou cadastre um novo atleta.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      athletes.map((athlete) => {
                        const statusCfg = STATUS_CONFIG[athlete.status];
                        const medicalStatus = athlete.medicalStatus ?? (athlete.medicalClearance ? 'OK' : 'PENDING');
                        const medicalUi = MEDICAL_STATUS_UI[medicalStatus];
                        return (
                          <tr
                            key={athlete.id}
                            className="transition-colors hover:bg-slate-50/80"
                          >
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                {athlete.photoUrl ? (
                                  <img
                                    src={athlete.photoUrl}
                                    alt={athlete.fullName}
                                    className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover"
                                  />
                                ) : (
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-kp-black text-xs font-bold text-white">
                                    {athlete.fullName
                                      .split(' ')
                                      .slice(0, 2)
                                      .map((part) => part[0])
                                      .join('')
                                      .toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/athletes/${athlete.id}`)}
                                    className="block max-w-full truncate text-left font-semibold text-slate-900 hover:text-kp-red hover:underline"
                                    title="Abrir ficha do atleta"
                                  >
                                    {athlete.fullName}
                                  </button>
                                  <p className="truncate text-xs text-slate-500">
                                    {athlete.nickname ? `"${athlete.nickname}" · ` : ''}
                                    Matrícula: {formatDateBR(athlete.enrollmentDate)}
                                  </p>
                                  {athlete.classGroups && athlete.classGroups.length > 0 && (
                                    <p className="truncate text-xs text-slate-500">
                                      Turmas: {athlete.classGroups.map((c) => c.name).join(', ')}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <BeltBadge belt={athlete.belt} stripes={athlete.stripes} />
                            </td>
                            <td className="px-5 py-4">
                              <div className="space-y-0.5 text-xs">
                                <p className="flex items-center gap-1.5 font-medium text-slate-800">
                                  <Phone className="h-3 w-3 text-slate-400" />
                                  {athlete.phone || '—'}
                                </p>
                                {athlete.email && (
                                  <p className="truncate text-slate-500">{athlete.email}</p>
                                )}
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusCfg.className}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${statusCfg.dot}`} />
                                {statusCfg.label}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-semibold ${medicalUi.className}`}
                                title={
                                  athlete.medicalExpiresAt
                                    ? `Validade: ${formatDateBR(athlete.medicalExpiresAt)}`
                                    : undefined
                                }
                              >
                                {medicalStatus === 'OK' ? (
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                ) : (
                                  <ShieldAlert className="h-3.5 w-3.5" />
                                )}
                                {medicalUi.label}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => navigate(`/athletes/${athlete.id}`)}
                                  className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                  title="Ver ficha do atleta"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCardAthlete(athlete)}
                                  className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                  title="Cartão / QR Code"
                                >
                                  <CreditCard className="h-4 w-4" />
                                </button>
                                {canManage && (
                                  <button
                                    type="button"
                                    onClick={() => handleEditClick(athlete)}
                                    className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                    title="Editar atleta"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExitReason('');
                                      setDeletingAthlete(athlete);
                                    }}
                                    className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-kp-red"
                                    title="Arquivar atleta"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
                  <span>
                    Mostrando página <strong>{page}</strong> de <strong>{totalPages}</strong> (
                    {total} registros)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page <= 1}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Anterior
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page >= totalPages}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      Próxima
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'archived' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={archivedSearch}
                  onChange={(e) => {
                    setArchivedSearch(e.target.value);
                    setArchivedPage(1);
                  }}
                  placeholder="Buscar atleta arquivado por nome, apelido, telefone, e-mail ou CPF..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-kp-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-kp-red/10"
                />
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Atleta</th>
                      <th className="px-5 py-3.5">Graduação</th>
                      <th className="px-5 py-3.5">Arquivado em</th>
                      <th className="px-5 py-3.5">Motivo</th>
                      <th className="px-5 py-3.5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {archivedLoading ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                          Carregando arquivados...
                        </td>
                      </tr>
                    ) : archived.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-12 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500">
                            <ArchiveRestore className="h-8 w-8 text-slate-300" />
                            <p className="font-medium text-slate-700">
                              Nenhum atleta arquivado
                            </p>
                            <p className="text-xs text-slate-400">
                              Atletas removidos da lista ficam aqui e podem ser restaurados com
                              todo o histórico.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      archived.map((athlete) => (
                        <tr key={athlete.id} className="transition-colors hover:bg-slate-50/80">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">{athlete.fullName}</p>
                            <p className="text-xs text-slate-500">
                              {athlete.nickname ? `"${athlete.nickname}" · ` : ''}
                              {athlete.phone || 'Sem telefone'}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <BeltBadge belt={athlete.belt} stripes={athlete.stripes} />
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-600">
                            {formatDateBR(athlete.deletedAt ?? null)}
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-600">
                            {athlete.exitReason || '—'}
                          </td>
                          <td className="px-5 py-4 text-right">
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => handleRestore(athlete)}
                                disabled={restoringId === athlete.id}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
                              >
                                <ArchiveRestore className="h-3.5 w-3.5" />
                                {restoringId === athlete.id ? 'Restaurando...' : 'Restaurar'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {archivedTotalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
                  <span>
                    Página <strong>{archivedPage}</strong> de <strong>{archivedTotalPages}</strong>{' '}
                    ({archivedTotal} registros)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setArchivedPage((p) => Math.max(1, p - 1))}
                      disabled={archivedPage <= 1}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Anterior
                    </button>
                    <button
                      type="button"
                      onClick={() => setArchivedPage((p) => Math.min(archivedTotalPages, p + 1))}
                      disabled={archivedPage >= archivedTotalPages}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      Próxima
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'duplicates' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
              Cadastros com o mesmo CPF, e-mail ou telefone aparecem abaixo. Ao mesclar, todo o
              histórico (presenças, graduações, turmas e documentos) é movido para o cadastro
              principal e o cadastro secundário é removido.
            </div>

            {duplicatesLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Procurando possíveis duplicados...
              </div>
            ) : duplicateGroups.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <div className="flex flex-col items-center gap-2 text-slate-500">
                  <Copy className="h-8 w-8 text-slate-300" />
                  <p className="font-medium text-slate-700">Nenhum duplicado encontrado</p>
                  <p className="text-xs text-slate-400">
                    Não há atletas ativos com o mesmo CPF, e-mail ou telefone.
                  </p>
                </div>
              </div>
            ) : (
              duplicateGroups.map((group) => (
                <div
                  key={group.key}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <p className="mb-3 text-xs font-bold uppercase tracking-wider text-kp-red">
                    Mesmo {DUPLICATE_FIELD_LABELS[group.field]}: {group.value}
                  </p>
                  <div className="grid gap-3 md:grid-cols-2">
                    {group.athletes.map((athlete) => (
                      <div
                        key={athlete.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {athlete.fullName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {athlete.nickname ? `"${athlete.nickname}" · ` : ''}
                            {athlete.phone || 'Sem telefone'}
                            {athlete.email ? ` · ${athlete.email}` : ''}
                          </p>
                          <div className="mt-1">
                            <BeltBadge belt={athlete.belt} stripes={athlete.stripes} />
                          </div>
                        </div>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() =>
                              setMergeTarget({
                                primary: athlete,
                                secondaries: group.athletes.filter((a) => a.id !== athlete.id),
                              })
                            }
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-kp-red hover:text-kp-red"
                          >
                            <GitMerge className="h-3.5 w-3.5" />
                            Manter este
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <AthleteModal
        open={modalOpen}
        athlete={editingAthlete}
        onClose={() => setModalOpen(false)}
        onSubmit={handleFormSubmit}
      />

      <ImportAthletesModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={fetchAthletes}
      />

      <AthleteCardModal athlete={cardAthlete} onClose={() => setCardAthlete(null)} />

      <ConfirmDialog
        open={Boolean(deletingAthlete)}
        title="Arquivar atleta?"
        description={`"${deletingAthlete?.fullName}" sairá da lista de atletas, mas o histórico de presenças e graduações será preservado. Você poderá restaurá-lo na aba Arquivados.`}
        confirmLabel="Arquivar atleta"
        cancelLabel="Cancelar"
        variant="danger"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setDeletingAthlete(null);
          setExitReason('');
        }}
      >
        <div>
          <label
            htmlFor="exitReason"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Motivo da saída (opcional)
          </label>
          <select
            id="exitReason"
            value={exitReason}
            onChange={(e) => setExitReason(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-kp-red focus:outline-none"
          >
            <option value="">Não informar</option>
            {EXIT_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {reason}
              </option>
            ))}
          </select>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(mergeTarget)}
        title="Mesclar cadastros?"
        description={
          mergeTarget
            ? `Todo o histórico de ${mergeTarget.secondaries.map((a) => a.fullName).join(', ')} será movido para "${mergeTarget.primary.fullName}" e o cadastro secundário será removido. Esta ação não pode ser desfeita.`
            : ''
        }
        confirmLabel="Mesclar cadastros"
        cancelLabel="Cancelar"
        variant="danger"
        loading={isMerging}
        onConfirm={handleConfirmMerge}
        onCancel={() => setMergeTarget(null)}
      />
    </Layout>
  );
}
