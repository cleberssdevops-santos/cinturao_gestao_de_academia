import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Award,
  CalendarDays,
  CheckSquare,
  CreditCard,
  Download,
  FileText,
  Flame,
  HeartPulse,
  History,
  Loader2,
  Pencil,
  Phone,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { BeltBadge } from '@/components/ui/BeltBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { AthleteModal, type AthleteFormValues } from '@/components/athletes/AthleteModal';
import { AthleteCardModal } from '@/components/athletes/AthleteCardModal';
import { AttendanceCalendar } from '@/components/athletes/AttendanceCalendar';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/utils/api';
import type {
  AthleteDocument,
  AthleteOverviewResponse,
  Belt,
  ClassGroup,
  DocumentType,
  MedicalStatus,
} from '@/types';
import { BELT_CONFIG, formatCpf, formatDateBR, STATUS_CONFIG } from '@/utils/belt';

const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  MEDICAL_CERTIFICATE: 'Atestado médico',
  IMAGE_TERM: 'Termo de imagem',
  REGISTRATION_FORM: 'Ficha de inscrição',
  OTHER: 'Outro',
};

const MEDICAL_STATUS_CONFIG: Record<MedicalStatus, { label: string; className: string }> = {
  OK: { label: 'Atestado em dia', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  EXPIRING: { label: 'Atestado vence em breve', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  EXPIRED: { label: 'Atestado vencido', className: 'bg-red-50 text-red-700 border-red-200' },
  PENDING: { label: 'Atestado pendente', className: 'bg-amber-50 text-amber-700 border-amber-200' },
};

function formatDateTimeBR(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function todayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-slate-800">{value || '—'}</dd>
    </div>
  );
}

export function AthleteDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const canManage = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']);

  const [data, setData] = useState<AthleteOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);

  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [presenceOpen, setPresenceOpen] = useState(false);
  const [presenceClassId, setPresenceClassId] = useState('');
  const [presenceDate, setPresenceDate] = useState(todayISO);
  const [savingPresence, setSavingPresence] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [promoBelt, setPromoBelt] = useState<Belt>('WHITE');
  const [promoStripes, setPromoStripes] = useState(0);
  const [promoDate, setPromoDate] = useState(todayISO);
  const [promoNotes, setPromoNotes] = useState('');
  const [savingPromo, setSavingPromo] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [exitReason, setExitReason] = useState('');
  const [archiving, setArchiving] = useState(false);

  const [docType, setDocType] = useState<DocumentType>('MEDICAL_CERTIFICATE');
  const [docTitle, setDocTitle] = useState('');
  const [docIssuedAt, setDocIssuedAt] = useState('');
  const [docExpiresAt, setDocExpiresAt] = useState('');
  const [docFile, setDocFile] = useState<{ dataUrl: string; name: string } | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [removingDocId, setRemovingDocId] = useState<string | null>(null);
  const docFileRef = useRef<HTMLInputElement>(null);

  const loadOverview = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AthleteOverviewResponse>(`/api/athletes/${id}/overview`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar a ficha do atleta.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!canManage) return;
    apiRequest<{ classes: ClassGroup[] }>('/api/classes')
      .then((res) => setClasses(res.classes.filter((item) => item.isActive)))
      .catch(() => setClasses([]));
  }, [canManage]);

  const handleFormSubmit = async (values: AthleteFormValues) => {
    if (!data) return;
    const athleteId = data.athlete.id;
    const { photoUrl, ...rest } = values;
    const photoIsDataUrl = typeof photoUrl === 'string' && photoUrl.startsWith('data:');
    const photoRemoved = !photoUrl && Boolean(data.athlete.photoUrl);

    await apiRequest(`/api/athletes/${athleteId}`, {
      method: 'PATCH',
      body: JSON.stringify({ ...rest, photoUrl: photoIsDataUrl ? undefined : photoUrl }),
    });

    if (photoIsDataUrl && photoUrl) {
      await apiRequest(`/api/athletes/${athleteId}/photo`, {
        method: 'POST',
        body: JSON.stringify({ dataUrl: photoUrl }),
      });
    } else if (photoRemoved) {
      await apiRequest(`/api/athletes/${athleteId}/photo`, { method: 'DELETE' });
    }

    toast.success('Atleta atualizado com sucesso.');
    setEditOpen(false);
    await loadOverview();
  };

  const handleDocFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      toast.error('Envie uma imagem (JPG, PNG, WEBP) ou um PDF.');
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('O arquivo deve ter no máximo 5 MB.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDocFile({ dataUrl: String(reader.result), name: file.name });
      if (!docTitle.trim()) {
        setDocTitle(
          file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Documento'
        );
      }
    };
    reader.onerror = () => toast.error('Erro ao ler o arquivo.');
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleUploadDocument = async () => {
    if (!data) return;
    if (!docFile) {
      toast.error('Selecione um arquivo para anexar.');
      return;
    }
    if (docTitle.trim().length < 2) {
      toast.error('Informe um título para o documento.');
      return;
    }
    setUploadingDoc(true);
    try {
      await apiRequest(`/api/athletes/${data.athlete.id}/documents`, {
        method: 'POST',
        body: JSON.stringify({
          type: docType,
          title: docTitle.trim(),
          dataUrl: docFile.dataUrl,
          fileName: docFile.name,
          issuedAt: docIssuedAt || undefined,
          expiresAt: docExpiresAt || undefined,
        }),
      });
      toast.success('Documento anexado com sucesso.');
      setDocType('MEDICAL_CERTIFICATE');
      setDocTitle('');
      setDocIssuedAt('');
      setDocExpiresAt('');
      setDocFile(null);
      await loadOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao anexar documento.');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleRemoveDocument = async (doc: AthleteDocument) => {
    if (!data) return;
    setRemovingDocId(doc.id);
    try {
      await apiRequest(`/api/athletes/${data.athlete.id}/documents/${doc.id}`, {
        method: 'DELETE',
      });
      toast.success('Documento removido.');
      await loadOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao remover documento.');
    } finally {
      setRemovingDocId(null);
    }
  };

  const handleRegisterPresence = async () => {
    if (!data) return;
    if (!presenceClassId) {
      toast.error('Selecione a turma.');
      return;
    }
    setSavingPresence(true);
    try {
      const res = await apiRequest<{
        healthWarnings?: { fullName: string; healthNotes: string }[];
      }>('/api/attendance/check-in', {
        method: 'POST',
        body: JSON.stringify({
          classGroupId: presenceClassId,
          athleteIds: [data.athlete.id],
          checkInDate: presenceDate,
        }),
      });
      toast.success('Presença registrada.');
      if (res.healthWarnings && res.healthWarnings.length > 0) {
        toast.warning(`Atenção à saúde: ${res.healthWarnings[0].healthNotes}`, { duration: 8000 });
      }
      setPresenceOpen(false);
      await loadOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao registrar presença.');
    } finally {
      setSavingPresence(false);
    }
  };

  const handlePromote = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!data) return;
    setSavingPromo(true);
    try {
      await apiRequest('/api/graduations/promote', {
        method: 'POST',
        body: JSON.stringify({
          athleteId: data.athlete.id,
          belt: promoBelt,
          stripes: promoStripes,
          promotedAt: promoDate,
          notes: promoNotes.trim() || undefined,
        }),
      });
      toast.success('Graduação registrada.');
      setPromoteOpen(false);
      setPromoNotes('');
      await loadOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao registrar graduação.');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleArchive = async () => {
    if (!data) return;
    setArchiving(true);
    try {
      await apiRequest(`/api/athletes/${data.athlete.id}`, {
        method: 'DELETE',
        body: JSON.stringify({ exitReason: exitReason.trim() || undefined }),
      });
      toast.success('Atleta arquivado.');
      navigate('/athletes');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao arquivar atleta.');
    } finally {
      setArchiving(false);
    }
  };

  if (loading && !data) {
    return (
      <Layout title="Ficha do atleta" subtitle="Carregando...">
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-kp-red" />
          Carregando ficha do atleta...
        </div>
      </Layout>
    );
  }

  if (error || !data) {
    return (
      <Layout title="Ficha do atleta" subtitle="Atleta não encontrado">
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            {error || 'Atleta não encontrado nesta unidade.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/athletes')}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-kp-red px-4 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para atletas
          </button>
        </div>
      </Layout>
    );
  }

  const { athlete, stats, recentAttendances, beltHistory, documents } = data;
  const attendanceDays = data.attendanceDays || [];
  const attendanceByClass = data.attendanceByClass || [];
  const statusCfg = STATUS_CONFIG[athlete.status];
  const medicalCfg = MEDICAL_STATUS_CONFIG[athlete.medicalStatus ?? 'PENDING'];
  const initials = athlete.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <Layout title="Ficha do atleta" subtitle={athlete.fullName}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/athletes"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para atletas
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCardOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <CreditCard className="h-4 w-4" />
              Cartão / QR Code
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPresenceClassId(athlete.classGroups?.[0]?.id ?? '');
                    setPresenceDate(todayISO());
                    setPresenceOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <CheckSquare className="h-4 w-4" />
                  Registrar presença
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPromoBelt(athlete.belt);
                    setPromoStripes(athlete.stripes);
                    setPromoDate(todayISO());
                    setPromoNotes('');
                    setPromoteOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Award className="h-4 w-4" />
                  Graduar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExitReason('');
                    setArchiveOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Archive className="h-4 w-4" />
                  Arquivar
                </button>
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-kp-red px-4 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark"
                >
                  <Pencil className="h-4 w-4" />
                  Editar atleta
                </button>
              </>
            )}
          </div>
        </div>

        {/* Cabeçalho do atleta */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {athlete.photoUrl ? (
              <img
                src={athlete.photoUrl}
                alt={athlete.fullName}
                className="h-20 w-20 shrink-0 rounded-2xl border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-kp-black text-xl font-bold text-white">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-slate-900">{athlete.fullName}</h1>
                {athlete.nickname && (
                  <span className="text-sm text-slate-500">"{athlete.nickname}"</span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <BeltBadge belt={athlete.belt} stripes={athlete.stripes} />
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusCfg.className}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${statusCfg.dot}`} />
                  {statusCfg.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${medicalCfg.className}`}
                >
                  {athlete.medicalStatus === 'OK' ? (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  )}
                  {medicalCfg.label}
                  {athlete.medicalExpiresAt ? ` · ${formatDateBR(athlete.medicalExpiresAt)}` : ''}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {athlete.classGroups && athlete.classGroups.length > 0
                    ? athlete.classGroups.map((c) => c.name).join(' · ')
                    : 'Sem turma vinculada'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5" />
                  Matrícula: {formatDateBR(athlete.enrollmentDate)}
                </span>
                {athlete.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" />
                    {athlete.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          {athlete.healthNotes && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <HeartPulse className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-amber-700">
                  Restrições de saúde / lesões
                </p>
                <p className="mt-0.5 whitespace-pre-line">{athlete.healthNotes}</p>
              </div>
            </div>
          )}
        </div>

        {/* Indicadores */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total de treinos
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{stats.totalClasses}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Últimos 30 dias
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{stats.classesLast30Days}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Flame className="h-3.5 w-3.5 text-kp-red" />
              Sequência atual
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {stats.streak}
              <span className="ml-1 text-xs font-medium text-slate-400">treino(s)</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Flame className="h-3.5 w-3.5 text-amber-500" />
              Recorde de sequência
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {stats.bestStreak ?? 0}
              <span className="ml-1 text-xs font-medium text-slate-400">treino(s)</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Último treino
            </p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {formatDateTimeBR(stats.lastCheckInAt)}
            </p>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Coluna esquerda */}
          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-kp-red">
                Dados pessoais e contato
              </h2>
              <dl className="grid gap-4 sm:grid-cols-2">
                <InfoRow label="CPF" value={formatCpf(athlete.cpf)} />
                <InfoRow label="Nascimento" value={formatDateBR(athlete.birthDate)} />
                <InfoRow label="Gênero" value={athlete.gender} />
                <InfoRow label="Categoria de peso" value={athlete.weightCategory} />
                <InfoRow label="E-mail" value={athlete.email} />
                <InfoRow label="Telefone" value={athlete.phone} />
                <InfoRow label="Contato de emergência" value={athlete.emergencyContactName} />
                <InfoRow label="Telefone de emergência" value={athlete.emergencyContactPhone} />
                <InfoRow label="Responsável" value={athlete.guardianName} />
                <InfoRow label="Telefone do responsável" value={athlete.guardianPhone} />
                <InfoRow label="E-mail do responsável" value={athlete.guardianEmail} />
              </dl>
              {athlete.notes && (
                <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Observações
                  </p>
                  <p className="mt-1 whitespace-pre-line">{athlete.notes}</p>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-kp-red">
                Avaliação & Competição
              </h2>
              <dl className="grid gap-4 sm:grid-cols-2">
                <InfoRow
                  label="Avaliação técnica"
                  value={
                    athlete.technicalEvaluation !== null && athlete.technicalEvaluation !== undefined
                      ? `${athlete.technicalEvaluation} / 10`
                      : null
                  }
                />
                <InfoRow
                  label="Comportamento"
                  value={
                    athlete.behaviorEvaluation !== null && athlete.behaviorEvaluation !== undefined
                      ? `${athlete.behaviorEvaluation} / 10`
                      : null
                  }
                />
              </dl>
              {athlete.competitionResults && (
                <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Resultados em competição
                  </p>
                  <p className="mt-1 whitespace-pre-line">{athlete.competitionResults}</p>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-kp-red">
                <History className="h-3.5 w-3.5" />
                Histórico de graduação
              </h2>
              {beltHistory.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhuma graduação registrada ainda.</p>
              ) : (
                <ul className="space-y-3">
                  {beltHistory.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3">
                      <div>
                        <BeltBadge belt={item.belt} stripes={item.stripes} />
                        {item.notes && (
                          <p className="mt-1 text-xs text-slate-500">{item.notes}</p>
                        )}
                        {(item.promotedByUser?.name || item.promotedBy) && (
                          <p className="mt-0.5 text-xs text-slate-500">
                            Responsável: {item.promotedByUser?.name || item.promotedBy}
                            {item.promotedByUser && (
                              <span className="ml-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                usuário vinculado
                              </span>
                            )}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-xs font-medium text-slate-500">
                        {formatDateBR(item.promotedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-kp-red">
                <CalendarDays className="h-3.5 w-3.5" />
                Frequência
              </h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <AttendanceCalendar days={attendanceDays} />
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Treinos por turma
                  </p>
                  {attendanceByClass.length === 0 ? (
                    <p className="text-sm text-slate-500">Nenhuma presença registrada ainda.</p>
                  ) : (
                    <ul className="space-y-2">
                      {attendanceByClass.map((item) => {
                        const max = attendanceByClass[0]?.count || 1;
                        return (
                          <li key={item.classGroupId}>
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-medium text-slate-700">
                                {item.name}
                              </span>
                              <span className="shrink-0 font-bold text-slate-900">
                                {item.count}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-kp-red"
                                style={{ width: `${Math.round((item.count / max) * 100)}%` }}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-kp-red">
                <CalendarDays className="h-3.5 w-3.5" />
                Últimos treinos
              </h2>
              {recentAttendances.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhuma presença registrada ainda.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {recentAttendances.map((att) => (
                    <li key={att.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{att.classGroup.name}</p>
                        <p className="text-xs text-slate-500">
                          {att.classGroup.startTime}–{att.classGroup.endTime}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-slate-500">
                        {formatDateBR(att.checkInDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Coluna direita: documentos */}
          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-kp-red">
                <FileText className="h-3.5 w-3.5" />
                Documentos e atestado médico
              </h2>

              {documents.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhum documento anexado.</p>
              ) : (
                <ul className="space-y-2.5">
                  {documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{doc.title}</p>
                        <p className="text-xs text-slate-500">
                          {DOCUMENT_TYPE_LABELS[doc.type]} · {formatBytes(doc.size)}
                          {doc.issuedAt ? ` · Emitido em ${formatDateBR(doc.issuedAt)}` : ''}
                        </p>
                        {doc.expiresAt && (
                          <p
                            className={`mt-0.5 inline-flex items-center gap-1 text-xs font-semibold ${
                              doc.expired ? 'text-red-600' : 'text-slate-600'
                            }`}
                          >
                            {doc.expired && <AlertTriangle className="h-3 w-3" />}
                            {doc.expired ? 'Vencido em ' : 'Válido até '}
                            {formatDateBR(doc.expiresAt)}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="Abrir / baixar documento"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => handleRemoveDocument(doc)}
                            disabled={removingDocId === doc.id}
                            className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-kp-red disabled:opacity-50"
                            title="Remover documento"
                          >
                            {removingDocId === doc.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {canManage && (
                <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <Plus className="h-3.5 w-3.5" />
                    Anexar documento
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="docType">
                        Tipo
                      </label>
                      <select
                        id="docType"
                        value={docType}
                        onChange={(e) => setDocType(e.target.value as DocumentType)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-kp-red focus:outline-none"
                      >
                        {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map((type) => (
                          <option key={type} value={type}>
                            {DOCUMENT_TYPE_LABELS[type]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="docTitle">
                        Título
                      </label>
                      <input
                        id="docTitle"
                        type="text"
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        placeholder="Ex.: Atestado médico 2026"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-kp-red focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="docIssuedAt">
                        Emissão (opcional)
                      </label>
                      <input
                        id="docIssuedAt"
                        type="date"
                        value={docIssuedAt}
                        onChange={(e) => setDocIssuedAt(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-kp-red focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="docExpiresAt">
                        Validade (opcional)
                      </label>
                      <input
                        id="docExpiresAt"
                        type="date"
                        value={docExpiresAt}
                        onChange={(e) => setDocExpiresAt(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-kp-red focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      ref={docFileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleDocFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => docFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-kp-red hover:text-kp-red"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {docFile ? 'Trocar arquivo' : 'Selecionar arquivo'}
                    </button>
                    {docFile && (
                      <span className="truncate text-xs text-slate-600">{docFile.name}</span>
                    )}
                    <button
                      type="button"
                      onClick={handleUploadDocument}
                      disabled={uploadingDoc || !docFile}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-kp-red px-4 py-2 text-xs font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
                    >
                      {uploadingDoc && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Anexar
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Imagens (JPG, PNG, WEBP) ou PDF, até 5 MB. O atestado com validade gera alerta
                    automático na lista de atletas e no check-in.
                  </p>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-kp-red">
                Graduação atual
              </h2>
              <div className="flex items-center gap-3">
                <BeltBadge belt={athlete.belt} stripes={athlete.stripes} />
                <span className="text-xs text-slate-500">
                  {BELT_CONFIG[athlete.belt].label}
                  {athlete.stripes > 0 ? ` · ${athlete.stripes}º grau` : ' · sem grau'}
                </span>
              </div>
            </section>
          </div>
        </div>
      </div>

      <AthleteModal
        open={editOpen}
        athlete={athlete}
        onClose={() => setEditOpen(false)}
        onSubmit={handleFormSubmit}
      />

      <AthleteCardModal athlete={cardOpen ? athlete : null} onClose={() => setCardOpen(false)} />

      {presenceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={savingPresence ? undefined : () => setPresenceOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-900">Registrar presença</h3>
            <p className="mt-1 text-sm text-slate-500">
              A presença entra na contagem de aulas de {athlete.fullName}.
            </p>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Turma
                </span>
                <select
                  value={presenceClassId}
                  onChange={(event) => setPresenceClassId(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-kp-red focus:outline-none"
                >
                  <option value="">Selecione a turma</option>
                  {classes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.startTime}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Data
                </span>
                <input
                  type="date"
                  value={presenceDate}
                  onChange={(event) => setPresenceDate(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-kp-red focus:outline-none"
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPresenceOpen(false)}
                disabled={savingPresence}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleRegisterPresence}
                disabled={savingPresence}
                className="inline-flex items-center gap-1.5 rounded-xl bg-kp-red px-4 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
              >
                {savingPresence && <Loader2 className="h-4 w-4 animate-spin" />}
                Registrar
              </button>
            </div>
          </div>
        </div>
      )}

      {promoteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={savingPromo ? undefined : () => setPromoteOpen(false)}
          />
          <form
            onSubmit={handlePromote}
            className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-slate-900">Registrar graduação</h3>
            <p className="mt-1 text-sm text-slate-500">
              Faixa e grau atuais: {BELT_CONFIG[athlete.belt].label}
              {athlete.stripes > 0 ? ` · ${athlete.stripes}º grau` : ' · sem grau'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Nova faixa
                </span>
                <select
                  value={promoBelt}
                  onChange={(event) => setPromoBelt(event.target.value as Belt)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-kp-red focus:outline-none"
                >
                  {(Object.keys(BELT_CONFIG) as Belt[]).map((belt) => (
                    <option key={belt} value={belt}>
                      {BELT_CONFIG[belt].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Graus
                </span>
                <select
                  value={promoStripes}
                  onChange={(event) => setPromoStripes(Number(event.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-kp-red focus:outline-none"
                >
                  {[0, 1, 2, 3, 4].map((value) => (
                    <option key={value} value={value}>
                      {value === 0 ? 'Sem grau' : `${value}º grau`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Data
                </span>
                <input
                  type="date"
                  value={promoDate}
                  onChange={(event) => setPromoDate(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-kp-red focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Observação
                </span>
                <input
                  type="text"
                  value={promoNotes}
                  onChange={(event) => setPromoNotes(event.target.value)}
                  placeholder="Opcional"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-kp-red focus:outline-none"
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPromoteOpen(false)}
                disabled={savingPromo}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingPromo}
                className="inline-flex items-center gap-1.5 rounded-xl bg-kp-red px-4 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
              >
                {savingPromo && <Loader2 className="h-4 w-4 animate-spin" />}
                Registrar graduação
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={archiveOpen}
        title="Arquivar atleta"
        description="O atleta sai da lista de ativos, mas todo o histórico é preservado e pode ser restaurado na aba Arquivados."
        confirmLabel="Arquivar atleta"
        loading={archiving}
        onConfirm={handleArchive}
        onCancel={() => setArchiveOpen(false)}
      >
        <label className="mt-4 block">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Motivo da saída (opcional)
          </span>
          <textarea
            value={exitReason}
            onChange={(event) => setExitReason(event.target.value)}
            rows={2}
            placeholder="Ex.: mudou de cidade, lesão, inadimplência"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-kp-red focus:outline-none"
          />
        </label>
      </ConfirmDialog>
    </Layout>
  );
}
