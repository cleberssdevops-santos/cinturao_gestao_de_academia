import { useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { ImageUp, RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Layout } from '@/components/layout/Layout';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/utils/api';
import {
  getBrandPalette,
  getBrandThemeStyle,
  getReadableTextColor,
  inspectLogoFile,
} from '@/utils/branding';
import type { TenantBranding } from '@/types';

const DEFAULT_BRAND_COLOR = '#E63917';

export function Branding() {
  const { hasRole, tenant, updateTenantBranding } = useAuth();
  const canManageBranding = hasRole(['SUPER_ADMIN', 'TENANT_ADMIN']);
  const [logoData, setLogoData] = useState(tenant?.branding?.logoData ?? null);
  const [primaryColor, setPrimaryColor] = useState(
    tenant?.branding?.primaryColor ?? DEFAULT_BRAND_COLOR
  );
  const [sidebarColor, setSidebarColor] = useState(tenant?.branding?.sidebarColor ?? null);
  const [brandName, setBrandName] = useState(
    tenant?.branding?.brandName ?? tenant?.name ?? ''
  );
  const [brandTagline, setBrandTagline] = useState(tenant?.branding?.brandTagline ?? '');
  const [brandDescription, setBrandDescription] = useState(
    tenant?.branding?.brandDescription ?? ''
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!canManageBranding || !tenant?.id) {
      setIsLoading(false);
      return;
    }

    let active = true;
    async function loadBranding() {
      setIsLoading(true);
      try {
        const data = await apiRequest<{ branding: TenantBranding }>('/api/tenants/branding');
        if (!active) return;
        setLogoData(data.branding.logoData);
        setPrimaryColor(data.branding.primaryColor ?? DEFAULT_BRAND_COLOR);
        setSidebarColor(data.branding.sidebarColor);
        setBrandName(data.branding.brandName ?? tenant?.name ?? '');
        setBrandTagline(data.branding.brandTagline ?? '');
        setBrandDescription(data.branding.brandDescription ?? '');
        updateTenantBranding(data.branding);
      } catch (error) {
        if (active) {
          toast.error(
            error instanceof Error ? error.message : 'Erro ao carregar a identidade visual.'
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadBranding();
    return () => {
      active = false;
    };
  }, [canManageBranding, tenant?.id, updateTenantBranding]);

  if (!canManageBranding) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleLogoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const result = await inspectLogoFile(file);
      setLogoData(result.dataUrl);
      setPrimaryColor(result.color);
      setSidebarColor(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível analisar a logo.');
    }
  };

  const handleSave = async () => {
    if (brandName.trim().length < 2) {
      toast.error('Informe um nome de marca com pelo menos 2 caracteres.');
      return;
    }

    setIsSaving(true);
    try {
      const data = await apiRequest<{ branding: TenantBranding }>('/api/tenants/branding', {
        method: 'PUT',
        body: JSON.stringify({
          logoData,
          primaryColor,
          sidebarColor,
          brandName,
          brandTagline: brandTagline.trim() || null,
          brandDescription: brandDescription.trim() || null,
        }),
      });
      setLogoData(data.branding.logoData);
      setPrimaryColor(data.branding.primaryColor ?? DEFAULT_BRAND_COLOR);
      setSidebarColor(data.branding.sidebarColor);
      setBrandName(data.branding.brandName ?? tenant?.name ?? '');
      setBrandTagline(data.branding.brandTagline ?? '');
      setBrandDescription(data.branding.brandDescription ?? '');
      updateTenantBranding(data.branding);
      toast.success('Identidade visual salva para esta unidade.');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Não foi possível salvar a identidade visual.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setLogoData(null);
    setPrimaryColor(DEFAULT_BRAND_COLOR);
    setSidebarColor(null);
    setBrandName(tenant?.name ?? 'KeyBJJ');
    setBrandTagline('');
    setBrandDescription('');
  };

  const palette = getBrandPalette(primaryColor, sidebarColor);
  const previewColor = palette.primary;
  const previewSidebarColor = palette.sidebar;
  const previewAccentColor = palette.brandOnSidebar;
  const previewAccentTextColor = getReadableTextColor(previewAccentColor);
  const previewThemeStyle = getBrandThemeStyle(primaryColor, sidebarColor);

  return (
    <Layout
      title="Identidade visual"
      subtitle={`Personalize a marca de ${tenant?.name || 'sua unidade'}`}
    >
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-slate-900">Marca da unidade</h2>
            <p className="mt-1 text-sm text-slate-500">
              Envie uma logo para extrair uma cor de destaque. Você pode ajustar a cor antes de
              salvar.
            </p>
          </div>

          <label
            htmlFor="brand-logo"
            className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center transition-colors hover:border-kp-red hover:bg-white"
          >
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-kp-red/10 text-kp-red">
              <ImageUp className="h-6 w-6" />
            </span>
            <span className="text-sm font-semibold text-slate-800">Selecionar logo</span>
            <span className="mt-1 text-xs text-slate-500">
              PNG, JPEG ou WebP · até 512 KB · máximo 4096 × 4096 px
            </span>
            <input
              id="brand-logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={handleLogoChange}
            />
          </label>

          <div className="mt-6">
            <label
              htmlFor="brand-color"
              className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-700"
            >
              Cor principal
            </label>
            <div className="flex items-center gap-3">
              <input
                id="brand-color"
                type="color"
                value={primaryColor}
                onChange={(event) => setPrimaryColor(event.target.value.toUpperCase())}
                className="h-11 w-14 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                aria-label="Escolher cor principal da unidade"
              />
              <span className="font-mono text-sm font-medium uppercase text-slate-700">
                {primaryColor}
              </span>
              <p className="ml-auto text-right text-xs text-slate-500">
                O contraste é ajustado para manter a leitura.
              </p>
            </div>
          </div>

          <div className="mt-6">
            <label
              htmlFor="brand-sidebar-color"
              className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-700"
            >
              Cor do menu e dos painéis laterais
            </label>
            <div className="flex items-center gap-3">
              <input
                id="brand-sidebar-color"
                type="color"
                value={sidebarColor ?? previewSidebarColor}
                onChange={(event) => setSidebarColor(event.target.value.toUpperCase())}
                className="h-11 w-14 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                aria-label="Escolher cor do menu e dos painéis laterais"
              />
              <span className="font-mono text-sm font-medium uppercase text-slate-700">
                {sidebarColor ?? previewSidebarColor}
              </span>
              <button
                type="button"
                onClick={() => setSidebarColor(null)}
                className="ml-auto text-xs font-semibold text-kp-red hover:underline"
              >
                Usar cor automática
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Por padrão, uma variação escura é derivada da cor principal. O contraste do menu é
              ajustado automaticamente para manter a leitura.
            </p>
            {sidebarColor && sidebarColor.toUpperCase() !== previewSidebarColor.toUpperCase() && (
              <p className="mt-1 text-xs font-medium text-slate-600">
                Cor ajustada para leitura no menu:{' '}
                <span className="font-mono">{previewSidebarColor}</span>
              </p>
            )}
          </div>

          <div className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="brand-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Nome da marca
              </label>
              <input
                id="brand-name"
                type="text"
                maxLength={80}
                required
                value={brandName}
                onChange={(event) => setBrandName(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-kp-red focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="brand-tagline"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Slogan ou texto curto
              </label>
              <input
                id="brand-tagline"
                type="text"
                maxLength={100}
                value={brandTagline}
                onChange={(event) => setBrandTagline(event.target.value)}
                placeholder="Ex.: Disciplina · Respeito · Evolução"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-kp-red focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="brand-description"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Apresentação da unidade
              </label>
              <textarea
                id="brand-description"
                rows={3}
                maxLength={300}
                value={brandDescription}
                onChange={(event) => setBrandDescription(event.target.value)}
                placeholder="Texto exibido na tela de login"
                className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-kp-red focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
              Restaurar padrão KeyBJJ
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isLoading || isSaving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-kp-red px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-kp-red-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {isSaving ? 'Salvando...' : 'Salvar identidade visual'}
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold text-slate-900">Pré-visualização</h2>
          <p className="mt-1 text-sm text-slate-500">
            Assim a identidade aparecerá no painel da unidade.
          </p>

          <div
            className="mt-6 overflow-hidden rounded-2xl bg-kp-sidebar text-white shadow-soft"
            style={previewThemeStyle}
          >
            <div className="flex min-h-44 items-center gap-4 p-5 sm:p-6">
              <img
                src={logoData || '/logo-kp.jpg'}
                alt={`Prévia da logo ${brandName || 'KeyBJJ'}`}
                className="h-16 w-16 shrink-0 rounded-full border-2 border-white/20 bg-white object-contain"
              />
              <div className="min-w-0">
                <p
                  className="truncate text-xs font-semibold uppercase tracking-[0.16em]"
                  style={{ color: previewAccentColor }}
                >
                  {brandName || tenant?.name || 'KeyBJJ'}
                </p>
                <h3 className="mt-1 text-xl font-extrabold">
                  {brandTagline || 'Bem-vindo ao seu painel'}
                </h3>
                <button
                  type="button"
                  className="mt-4 rounded-lg px-3 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: previewAccentColor,
                    color: previewAccentTextColor,
                  }}
                >
                  Ação principal
                </button>
              </div>
            </div>
            <div className="h-1.5" style={{ backgroundColor: previewColor }} />
          </div>

          {brandDescription.trim() && (
            <p className="mt-4 text-sm leading-relaxed text-slate-600">{brandDescription}</p>
          )}
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            A marca e a cor são aplicadas somente à unidade ativa. Unidades sem personalização
            continuam usando o tema padrão atual.
          </p>
        </section>
      </div>
    </Layout>
  );
}
