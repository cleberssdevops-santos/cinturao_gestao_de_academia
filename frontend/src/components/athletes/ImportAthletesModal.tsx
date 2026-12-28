import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest, downloadFile } from '@/utils/api';
import type { ImportPreview, ImportResult } from '@/types';
import { BELT_CONFIG } from '@/utils/belt';

interface ImportAthletesModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => Promise<void> | void;
}

const statusStyles: Record<string, string> = {
  valid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  duplicate: 'bg-amber-50 text-amber-700 border-amber-200',
  invalid: 'bg-red-50 text-red-700 border-red-200',
};

const statusLabels: Record<string, string> = {
  valid: 'Válido',
  duplicate: 'Duplicado',
  invalid: 'Com erro',
};

export function ImportAthletesModal({ open, onClose, onImported }: ImportAthletesModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [csvText, setCsvText] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  if (!open) return null;

  const reset = () => {
    setFileName(null);
    setCsvText(null);
    setPreview(null);
    setResult(null);
    setLoading(false);
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (importing) return;
    reset();
    onClose();
  };

  const handleDownloadTemplate = async () => {
    try {
      await downloadFile('/api/athletes/import/template', 'modelo-importacao-atletas.csv');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao baixar o modelo.');
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error('A planilha deve ter no máximo 2 MB.');
      event.target.value = '';
      return;
    }

    setResult(null);
    setLoading(true);
    try {
      const text = await file.text();
      setFileName(file.name);
      setCsvText(text);
      const data = await apiRequest<ImportPreview>('/api/athletes/import/preview', {
        method: 'POST',
        body: JSON.stringify({ csv: text, skipDuplicates: true }),
      });
      setPreview(data);
    } catch (error) {
      setPreview(null);
      setCsvText(null);
      setFileName(null);
      toast.error(error instanceof Error ? error.message : 'Erro ao ler a planilha.');
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!csvText) return;
    setImporting(true);
    try {
      const data = await apiRequest<ImportResult>('/api/athletes/import', {
        method: 'POST',
        body: JSON.stringify({ csv: csvText, skipDuplicates }),
      });
      setResult(data);
      toast.success(data.message);
      await onImported();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao importar atletas.');
    } finally {
      setImporting(false);
    }
  };

  const importableCount = preview
    ? preview.validCount + (skipDuplicates ? 0 : preview.duplicateCount)
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={importing ? undefined : handleClose}
      />
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
          <div>
            <h2 className="text-lg font-bold">Importar atletas por planilha</h2>
            <p className="text-xs text-neutral-400">
              Envie um arquivo CSV com os dados dos alunos
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {!preview && !result && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                <p className="font-semibold text-slate-800">Como funciona</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs">
                  <li>Baixe o modelo de planilha e preencha uma linha por atleta.</li>
                  <li>Salve como CSV (separado por ponto e vírgula ou vírgula).</li>
                  <li>Envie o arquivo abaixo para conferir as linhas antes de importar.</li>
                </ol>
                <p className="mt-2 text-xs text-slate-500">
                  Colunas: Nome, Apelido, CPF, Nascimento, Telefone, Email, Faixa, Grau, Turma,
                  Matricula, Responsavel, TelefoneResponsavel, Observacoes. Apenas o Nome é
                  obrigatório; a Turma precisa existir na unidade.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" />
                  Baixar modelo
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-kp-red px-4 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {loading ? 'Lendo planilha...' : 'Escolher arquivo CSV'}
                </button>
              </div>
            </div>
          )}

          {preview && !result && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <FileSpreadsheet className="h-4 w-4 text-kp-red" />
                  {fileName}
                </div>
                <button
                  type="button"
                  onClick={reset}
                  className="text-xs font-semibold text-kp-red hover:underline"
                >
                  Escolher outro arquivo
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Linhas
                  </p>
                  <p className="text-xl font-extrabold text-slate-900">{preview.totalRows}</p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                    Válidas
                  </p>
                  <p className="text-xl font-extrabold text-emerald-700">{preview.validCount}</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                    Duplicadas
                  </p>
                  <p className="text-xl font-extrabold text-amber-700">{preview.duplicateCount}</p>
                </div>
                <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-red-700">
                    Com erro
                  </p>
                  <p className="text-xl font-extrabold text-red-700">{preview.invalidCount}</p>
                </div>
              </div>

              <div className="max-h-72 overflow-auto rounded-2xl border border-slate-200">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Linha</th>
                      <th className="px-3 py-2">Nome</th>
                      <th className="px-3 py-2">Faixa / Grau</th>
                      <th className="px-3 py-2">Turma</th>
                      <th className="px-3 py-2">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.rows.map((row) => (
                      <tr key={row.line} className={row.status === 'invalid' ? 'bg-red-50/40' : ''}>
                        <td className="px-3 py-2 text-slate-500">{row.line}</td>
                        <td className="px-3 py-2 font-medium text-slate-800">
                          {row.fullName || '—'}
                          {row.nickname ? (
                            <span className="text-slate-400"> "{row.nickname}"</span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {BELT_CONFIG[row.belt]?.label ?? row.belt}
                          {row.stripes > 0 ? ` · ${row.stripes}º grau` : ''}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{row.classGroupName || '—'}</td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusStyles[row.status]}`}
                          >
                            {statusLabels[row.status]}
                          </span>
                          {row.errors.length > 0 && (
                            <p className="mt-1 text-[11px] text-red-600">{row.errors.join('; ')}</p>
                          )}
                          {row.status === 'duplicate' && row.duplicateReason && (
                            <p className="mt-1 text-[11px] text-amber-700">{row.duplicateReason}</p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-kp-red focus:ring-kp-red"
                />
                Ignorar linhas duplicadas (CPF já cadastrado ou repetido na planilha)
              </label>

              {preview.invalidCount > 0 && (
                <p className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  As linhas com erro não serão importadas. Corrija a planilha e envie novamente se
                  quiser incluí-las.
                </p>
              )}
            </div>
          )}

          {result && (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-6 text-center">
                <CheckCircle2 className="h-9 w-9 text-emerald-600" />
                <p className="text-base font-bold text-emerald-800">{result.message}</p>
                <p className="text-xs text-emerald-700">
                  {result.imported} importado(s) · {result.skipped} ignorado(s) ·{' '}
                  {result.invalidCount} com erro · {result.duplicateCount} duplicado(s)
                </p>
              </div>
              {result.failures.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <p className="mb-1 font-semibold">Linhas não importadas:</p>
                  <ul className="list-disc space-y-0.5 pl-5">
                    {result.failures.map((f) => (
                      <li key={`${f.line}-${f.name}`}>
                        Linha {f.line} — {f.name || 'sem nome'}: {f.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-4">
          {result ? (
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl bg-kp-red px-5 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark"
            >
              Concluir
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleClose}
                disabled={importing}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={!preview || importableCount === 0 || importing}
                className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-5 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
              >
                {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                Importar {importableCount > 0 ? `${importableCount} atleta(s)` : 'atletas'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
