import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Expand,
  HeartPulse,
  Loader2,
  QrCode,
  RotateCcw,
  Shrink,
  Undo2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/utils/api';
import { BELT_CONFIG } from '@/utils/belt';
import type { Belt, ClassGroup } from '@/types';

interface QrCheckInResponse {
  message: string;
  athlete: {
    id: string;
    fullName: string;
    nickname: string | null;
    photoUrl: string | null;
    belt: Belt;
    stripes: number;
  };
  classGroup: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
    instructorName: string | null;
  };
  attendance: { id: string; checkInDate: string; createdAt: string };
  healthWarnings: { athleteId: string; fullName: string; healthNotes: string }[];
}

interface KioskResult {
  type: 'success' | 'error';
  title: string;
  message: string;
  athlete?: QrCheckInResponse['athlete'];
  classGroup?: QrCheckInResponse['classGroup'];
  healthWarnings?: QrCheckInResponse['healthWarnings'];
}

interface LastCheckIn {
  id: string;
  athleteName: string;
  className: string;
}

function playTone(frequencies: number[], duration = 0.13) {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    frequencies.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.16;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const start = ctx.currentTime + index * duration;
      osc.start(start);
      osc.stop(start + duration);
    });
    setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, frequencies.length * duration * 1000 + 300);
  } catch {
    // som é opcional
  }
}

export function Kiosk() {
  const { tenant } = useAuth();
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [classGroupId, setClassGroupId] = useState('auto');
  const [manualCode, setManualCode] = useState('');
  const [result, setResult] = useState<KioskResult | null>(null);
  const [processing, setProcessing] = useState(false);
  const [lastCheckIn, setLastCheckIn] = useState<LastCheckIn | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [now, setNow] = useState(new Date());

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const resetTimerRef = useRef<number | null>(null);
  const handleCodeRef = useRef<(raw: string) => void>(() => undefined);
  const classGroupIdRef = useRef(classGroupId);
  classGroupIdRef.current = classGroupId;

  // Relógio
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Turmas ativas para seleção
  useEffect(() => {
    apiRequest<{ classes: ClassGroup[] }>('/api/classes')
      .then((data) => setClasses(data.classes.filter((c) => c.isActive)))
      .catch(() => setClasses([]));
  }, []);

  // Tela cheia
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      toast.error('Não foi possível alternar a tela cheia neste navegador.');
    }
  };

  const scheduleReset = useCallback((delay: number) => {
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => setResult(null), delay);
  }, []);

  const handleCode = useCallback(
    async (raw: string) => {
      const code = raw.trim();
      if (!code || processingRef.current) return;
      const nowMs = Date.now();
      if (lastScanRef.current.code === code && nowMs - lastScanRef.current.at < 4000) return;
      lastScanRef.current = { code, at: nowMs };

      processingRef.current = true;
      setProcessing(true);
      try {
        const selectedClass = classGroupIdRef.current;
        const res = await apiRequest<QrCheckInResponse>('/api/attendance/qr-check-in', {
          method: 'POST',
          body: JSON.stringify({
            code,
            ...(selectedClass !== 'auto' ? { classGroupId: selectedClass } : {}),
          }),
        });
        playTone([880, 1320]);
        setLastCheckIn({
          id: res.attendance.id,
          athleteName: res.athlete.fullName,
          className: res.classGroup.name,
        });
        setResult({
          type: 'success',
          title: res.athlete.fullName,
          message: `Presença registrada em ${res.classGroup.name} (${res.classGroup.startTime}–${res.classGroup.endTime})`,
          athlete: res.athlete,
          classGroup: res.classGroup,
          healthWarnings: res.healthWarnings,
        });
        scheduleReset(res.healthWarnings.length > 0 ? 8000 : 3500);
      } catch (error) {
        playTone([220, 180]);
        setResult({
          type: 'error',
          title: 'Presença não registrada',
          message: error instanceof Error ? error.message : 'Erro ao registrar presença.',
        });
        scheduleReset(5000);
      } finally {
        processingRef.current = false;
        setProcessing(false);
      }
    },
    [scheduleReset]
  );

  handleCodeRef.current = handleCode;

  // Leitor de QR pela câmera
  useEffect(() => {
    let cancelled = false;
    const scanner = new Html5Qrcode('kiosk-qr-reader');
    scannerRef.current = scanner;

    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => handleCodeRef.current(decodedText),
        () => undefined
      )
      .then(() => {
        if (!cancelled) setCameraReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(
            'Não foi possível acessar a câmera. Verifique a permissão do navegador ou use o campo manual / leitor USB.'
          );
        }
      });

    return () => {
      cancelled = true;
      const current = scannerRef.current;
      scannerRef.current = null;
      if (current) {
        current
          .stop()
          .then(() => current.clear())
          .catch(() => undefined);
      }
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  const handleManualSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const code = manualCode.trim();
    if (!code) return;
    setManualCode('');
    handleCode(code);
  };

  const handleUndoLast = async () => {
    if (!lastCheckIn) return;
    try {
      await apiRequest(`/api/attendance/${lastCheckIn.id}`, { method: 'DELETE' });
      toast.success(`Check-in de ${lastCheckIn.athleteName} desfeito.`);
      setLastCheckIn(null);
      setResult(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao desfazer check-in.');
    }
  };

  const clock = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateLabel = now.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="relative flex min-h-screen flex-col bg-slate-950 text-white">
      {/* Barra superior */}
      <header className="flex flex-wrap items-center gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src={tenant?.branding?.logoData || '/logo-kp.jpg'}
            alt="Logo"
            className="h-10 w-10 rounded-full border border-white/20 bg-white object-contain"
          />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-extrabold tracking-wide">
              {tenant?.branding?.brandName?.trim() || tenant?.name || 'KeyBJJ'}
            </p>
            <p className="text-[11px] uppercase tracking-widest text-neutral-400">
              Quiosque de check-in
            </p>
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <select
            aria-label="Turma do check-in"
            value={classGroupId}
            onChange={(e) => setClassGroupId(e.target.value)}
            className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white focus:border-kp-red focus:outline-none"
          >
            <option value="auto" className="text-slate-900">
              Automático (turma do dia do aluno)
            </option>
            {classes.map((c) => (
              <option key={c.id} value={c.id} className="text-slate-900">
                {c.name} · {c.startTime}–{c.endTime}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20"
          >
            {isFullscreen ? <Shrink className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
            {isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
          </button>
          <Link
            to="/check-in"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Link>
        </div>
      </header>

      <main className="grid flex-1 gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        {/* Câmera */}
        <section className="flex flex-col gap-3">
          <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-black/40 p-3">
            <div id="kiosk-qr-reader" className="w-full max-w-md overflow-hidden rounded-2xl" />
            {!cameraReady && !cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-neutral-400">
                <Loader2 className="h-6 w-6 animate-spin" />
                <p className="text-sm">Iniciando câmera...</p>
              </div>
            )}
            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <Camera className="h-10 w-10 text-neutral-500" />
                <p className="max-w-sm text-sm text-neutral-300">{cameraError}</p>
              </div>
            )}
          </div>
          <p className="flex items-center gap-2 text-xs text-neutral-400">
            <QrCode className="h-4 w-4" />
            Aponte o cartão do aluno com QR Code para a câmera. A presença é registrada na hora.
          </p>
        </section>

        {/* Lateral: relógio, manual, último check-in */}
        <section className="flex flex-col gap-4">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-neutral-400">
              <Clock className="h-4 w-4" />
              {dateLabel}
            </p>
            <p className="mt-1 text-5xl font-black tabular-nums tracking-tight">{clock}</p>
          </div>

          <form
            onSubmit={handleManualSubmit}
            className="rounded-3xl border border-white/10 bg-white/5 p-5"
          >
            <label htmlFor="kiosk-manual" className="mb-2 block text-sm font-semibold">
              Código manual ou leitor USB
            </label>
            <div className="flex gap-2">
              <input
                id="kiosk-manual"
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="athlete:00000000-0000-..."
                autoComplete="off"
                className="w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-kp-red focus:outline-none"
              />
              <button
                type="submit"
                disabled={processing || !manualCode.trim()}
                className="shrink-0 rounded-xl bg-kp-red px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-kp-red-dark disabled:opacity-50"
              >
                Registrar
              </button>
            </div>
          </form>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-neutral-400">
              Último check-in
            </p>
            {lastCheckIn ? (
              <div className="mt-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-bold">{lastCheckIn.athleteName}</p>
                  <p className="truncate text-sm text-neutral-400">{lastCheckIn.className}</p>
                </div>
                <button
                  type="button"
                  onClick={handleUndoLast}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm font-medium transition-colors hover:bg-white/20"
                >
                  <Undo2 className="h-4 w-4" />
                  Desfazer
                </button>
              </div>
            ) : (
              <p className="mt-2 text-sm text-neutral-400">
                Nenhum check-in registrado nesta sessão.
              </p>
            )}
          </div>
        </section>
      </main>

      {/* Feedback em tela cheia */}
      {result && (
        <div
          role="status"
          aria-live="assertive"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-8 text-center ${
            result.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'
          }`}
        >
          {result.type === 'success' ? (
            <CheckCircle2 className="h-24 w-24" />
          ) : (
            <XCircle className="h-24 w-24" />
          )}
          <p className="text-4xl font-black leading-tight sm:text-5xl">{result.title}</p>
          <p className="max-w-2xl text-lg font-medium opacity-95 sm:text-xl">{result.message}</p>
          {result.athlete && (
            <p className="text-sm font-semibold uppercase tracking-widest opacity-90">
              {BELT_CONFIG[result.athlete.belt]?.label || result.athlete.belt}
              {result.athlete.stripes > 0 ? ` · ${result.athlete.stripes} grau(s)` : ''}
            </p>
          )}
          {result.healthWarnings && result.healthWarnings.length > 0 && (
            <div className="mt-2 flex max-w-xl items-start gap-2 rounded-2xl bg-black/25 px-4 py-3 text-left text-sm">
              <HeartPulse className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-bold">Atenção à saúde</p>
                <p className="whitespace-pre-line opacity-95">
                  {result.healthWarnings[0].healthNotes}
                </p>
              </div>
            </div>
          )}
          {result.type === 'error' && (
            <p className="flex items-center gap-2 text-sm opacity-90">
              <AlertTriangle className="h-4 w-4" />
              Aguarde e tente novamente.
            </p>
          )}
          <button
            type="button"
            onClick={() => setResult(null)}
            className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-black/25 px-5 py-3 text-sm font-semibold transition-colors hover:bg-black/40"
          >
            <RotateCcw className="h-4 w-4" />
            Fechar
          </button>
        </div>
      )}
    </div>
  );
}
