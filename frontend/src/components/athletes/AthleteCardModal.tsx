import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CreditCard, Loader2, Printer, X } from 'lucide-react';
import { BeltBadge } from '@/components/ui/BeltBadge';
import { useAuth } from '@/context/AuthContext';
import type { Athlete } from '@/types';
import { BELT_CONFIG, formatDateBR } from '@/utils/belt';

interface AthleteCardModalProps {
  athlete: Athlete | null;
  onClose: () => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function AthleteCardModal({ athlete, onClose }: AthleteCardModalProps) {
  const { tenant } = useAuth();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!athlete) return;
    let cancelled = false;
    setQrDataUrl(null);
    QRCode.toDataURL(`athlete:${athlete.id}`, {
      width: 320,
      margin: 1,
      color: { dark: '#0A0A0A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [athlete]);

  if (!athlete) return null;

  const beltLabel = `${BELT_CONFIG[athlete.belt].label}${athlete.stripes > 0 ? ` · ${athlete.stripes}º grau` : ''}`;
  const classesLabel =
    athlete.classGroups && athlete.classGroups.length > 0
      ? athlete.classGroups.map((c) => c.name).join(' · ')
      : 'Sem turma vinculada';
  const brandName = tenant?.branding?.brandName || tenant?.name || 'Academia';
  const shortId = athlete.id.slice(0, 8).toUpperCase();

  const handlePrint = () => {
    if (!qrDataUrl) return;
    const win = window.open('', '_blank', 'width=720,height=520');
    if (!win) return;
    win.document.write(`<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Cartão — ${escapeHtml(athlete.fullName)}</title>
<style>
  @page { size: 85.6mm 54mm; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Segoe UI', Arial, sans-serif; background: #fff; }
  .card { width: 85.6mm; height: 54mm; display: flex; overflow: hidden; border-radius: 3mm; background: #0A0A0A; color: #fff; }
  .left { flex: 1; padding: 4mm 4mm 3mm; display: flex; flex-direction: column; justify-content: space-between; }
  .brand { font-size: 7pt; letter-spacing: 0.08em; text-transform: uppercase; color: #E63917; font-weight: 700; }
  .name { font-size: 11pt; font-weight: 800; line-height: 1.1; margin-top: 1.5mm; }
  .nick { font-size: 7.5pt; color: #a3a3a3; }
  .belt { display: inline-block; margin-top: 2mm; font-size: 7pt; font-weight: 700; padding: 0.8mm 2mm; border-radius: 99px; background: #E63917; color: #fff; }
  .classes { font-size: 6.5pt; color: #d4d4d4; margin-top: 1.5mm; }
  .id { font-size: 6pt; color: #737373; letter-spacing: 0.1em; }
  .right { width: 27mm; background: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 2mm; }
  .right img { width: 23mm; height: 23mm; }
  .right span { font-size: 5.5pt; color: #525252; margin-top: 1mm; font-weight: 600; }
</style>
</head>
<body>
  <div class="card">
    <div class="left">
      <div>
        <div class="brand">${escapeHtml(brandName)}</div>
        <div class="name">${escapeHtml(athlete.fullName)}</div>
        ${athlete.nickname ? `<div class="nick">"${escapeHtml(athlete.nickname)}"</div>` : ''}
        <div class="belt">${escapeHtml(beltLabel)}</div>
        <div class="classes">${escapeHtml(classesLabel)}</div>
      </div>
      <div class="id">MATRÍCULA ${escapeHtml(formatDateBR(athlete.enrollmentDate))} · ID ${escapeHtml(shortId)}</div>
    </div>
    <div class="right">
      <img src="${qrDataUrl}" alt="QR Code" />
      <span>Check-in</span>
    </div>
  </div>
  <script>window.onload = function () { window.focus(); window.print(); };</script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-kp-black px-6 py-4 text-white">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-kp-red" />
            <div>
              <h2 className="text-lg font-bold">Cartão do aluno</h2>
              <p className="text-xs text-neutral-400">Para impressão e check-in por QR Code</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          {/* Prévia do cartão */}
          <div className="mx-auto flex aspect-[85.6/54] w-full max-w-md overflow-hidden rounded-2xl bg-kp-black text-white shadow-lg">
            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-kp-red">
                  {brandName}
                </p>
                <p className="mt-1.5 text-lg font-extrabold leading-tight">{athlete.fullName}</p>
                {athlete.nickname && (
                  <p className="text-xs text-neutral-400">"{athlete.nickname}"</p>
                )}
                <div className="mt-2">
                  <BeltBadge belt={athlete.belt} stripes={athlete.stripes} />
                </div>
                <p className="mt-1.5 truncate text-[10px] text-neutral-300">{classesLabel}</p>
              </div>
              <p className="text-[9px] tracking-wider text-neutral-500">
                MATRÍCULA {formatDateBR(athlete.enrollmentDate)} · ID {shortId}
              </p>
            </div>
            <div className="flex w-28 shrink-0 flex-col items-center justify-center bg-white p-2">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="QR Code do aluno" className="h-24 w-24" />
              ) : (
                <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
              )}
              <span className="mt-1 text-[9px] font-semibold text-slate-600">Check-in</span>
            </div>
          </div>

          <p className="text-center text-xs text-slate-500">
            O QR Code identifica o aluno no check-in. Imprima em tamanho de crachá (85,6 × 54 mm) ou
            salve como PDF na janela de impressão.
          </p>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-2 rounded-xl bg-kp-red px-5 py-2 text-sm font-semibold text-white hover:bg-kp-red-dark disabled:opacity-60"
            >
              <Printer className="h-4 w-4" />
              Imprimir / Salvar PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
