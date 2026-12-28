import type { CSSProperties } from 'react';
import type { TenantBranding } from '@/types';

const DEFAULT_BRAND_COLOR = '#E63917';
const LAST_BRAND_STORAGE_KEY = 'keybjj:last-brand';

export interface PublicBranding {
  tenant: { name: string; slug: string };
  branding: TenantBranding;
}

export function getLastBrand(): PublicBranding | null {
  try {
    const stored = JSON.parse(localStorage.getItem(LAST_BRAND_STORAGE_KEY) || 'null');
    return stored?.tenant?.slug && stored?.branding ? stored : null;
  } catch {
    return null;
  }
}

export function saveLastBrand({ tenant, branding }: PublicBranding): void {
  try {
    localStorage.setItem(
      LAST_BRAND_STORAGE_KEY,
      JSON.stringify({ tenant: { name: tenant.name, slug: tenant.slug }, branding })
    );
  } catch {
    clearLastBrand();
  }
}

export function clearLastBrand(): void {
  try {
    localStorage.removeItem(LAST_BRAND_STORAGE_KEY);
  } catch {
    return;
  }
}

export type BrandThemeStyle = CSSProperties & {
  '--kp-brand-rgb': string;
  '--kp-brand-dark-rgb': string;
  '--kp-sidebar-rgb': string;
  '--kp-brand-on-sidebar-rgb': string;
};

export interface BrandPalette {
  primary: string;
  primaryDark: string;
  sidebar: string;
  brandOnSidebar: string;
}

interface RgbColor {
  red: number;
  green: number;
  blue: number;
}

const WHITE: RgbColor = { red: 255, green: 255, blue: 255 };
const DARK_TEXT: RgbColor = { red: 0, green: 0, blue: 0 };
const MIN_TEXT_CONTRAST = 4.5;
// O menu usa textos claros fixos (branco e cinza), então o fundo precisa ser escuro o bastante.
const MIN_SIDEBAR_CONTRAST = 12;

function parseHexColor(value: string | null | undefined): RgbColor | null {
  if (!value || !/^#[0-9a-fA-F]{6}$/.test(value)) return null;

  return {
    red: Number.parseInt(value.slice(1, 3), 16),
    green: Number.parseInt(value.slice(3, 5), 16),
    blue: Number.parseInt(value.slice(5, 7), 16),
  };
}

function toHex(color: RgbColor): string {
  return `#${[color.red, color.green, color.blue]
    .map((channel) => Math.min(255, Math.max(0, Math.round(channel))).toString(16).padStart(2, '0'))
    .join('')}`;
}

function toRgbTriplet(color: RgbColor): string {
  return `${Math.round(color.red)} ${Math.round(color.green)} ${Math.round(color.blue)}`;
}

function getRelativeLuminance(color: RgbColor): number {
  const weights = [0.2126, 0.7152, 0.0722];
  return [color.red, color.green, color.blue]
    .map((channel) => {
      const normalized = channel / 255;
      return normalized <= 0.04045
        ? normalized / 12.92
        : ((normalized + 0.055) / 1.055) ** 2.4;
    })
    .reduce((total, channel, index) => total + channel * weights[index], 0);
}

function getContrastRatio(first: RgbColor, second: RgbColor): number {
  const firstLuminance = getRelativeLuminance(first);
  const secondLuminance = getRelativeLuminance(second);
  return (
    (Math.max(firstLuminance, secondLuminance) + 0.05) /
    (Math.min(firstLuminance, secondLuminance) + 0.05)
  );
}

function mixColors(from: RgbColor, to: RgbColor, amount: number): RgbColor {
  return {
    red: from.red + (to.red - from.red) * amount,
    green: from.green + (to.green - from.green) * amount,
    blue: from.blue + (to.blue - from.blue) * amount,
  };
}

function roundColor(color: RgbColor): RgbColor {
  return {
    red: Math.round(color.red),
    green: Math.round(color.green),
    blue: Math.round(color.blue),
  };
}

function moveToward(value: number, target: number): number {
  if (value < target) return value + 1;
  if (value > target) return value - 1;
  return value;
}

function ensureContrast(color: RgbColor, background: RgbColor, minRatio: number): RgbColor {
  let candidate = roundColor(color);
  if (getContrastRatio(candidate, background) >= minRatio) return candidate;

  const target =
    getContrastRatio(WHITE, background) >= getContrastRatio(DARK_TEXT, background)
      ? WHITE
      : DARK_TEXT;
  if (getContrastRatio(target, background) < minRatio) return target;

  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (getContrastRatio(mixColors(candidate, target, middle), background) >= minRatio) {
      high = middle;
    } else {
      low = middle;
    }
  }

  candidate = roundColor(mixColors(candidate, target, high));
  // O arredondamento pode reduzir o contraste em centésimos; aproxima do alvo até garantir o mínimo.
  for (let step = 0; step < 255 && getContrastRatio(candidate, background) < minRatio; step += 1) {
    candidate = {
      red: moveToward(candidate.red, target.red),
      green: moveToward(candidate.green, target.green),
      blue: moveToward(candidate.blue, target.blue),
    };
  }
  return candidate;
}

export function getBrandPalette(
  primaryColor: string | null | undefined,
  sidebarColor: string | null | undefined
): BrandPalette {
  let primary = ensureContrast(
    parseHexColor(primaryColor) ?? parseHexColor(DEFAULT_BRAND_COLOR)!,
    WHITE,
    MIN_TEXT_CONTRAST
  );

  // Também precisa ser legível sobre os fundos suaves (10% da cor da marca) usados em selos e ícones.
  for (let step = 0; step < 5; step += 1) {
    const tint = mixColors(WHITE, primary, 0.1);
    const adjusted = ensureContrast(primary, tint, MIN_TEXT_CONTRAST);
    if (toHex(adjusted) === toHex(primary)) break;
    primary = adjusted;
  }

  const primaryDark = ensureContrast(
    mixColors(primary, DARK_TEXT, 0.18),
    WHITE,
    MIN_TEXT_CONTRAST
  );

  const sidebarBase =
    parseHexColor(sidebarColor) ?? mixColors(primary, DARK_TEXT, 0.72);
  const sidebar = ensureContrast(sidebarBase, WHITE, MIN_SIDEBAR_CONTRAST);
  const brandOnSidebar = ensureContrast(primary, sidebar, MIN_TEXT_CONTRAST);

  return {
    primary: toHex(primary),
    primaryDark: toHex(primaryDark),
    sidebar: toHex(sidebar),
    brandOnSidebar: toHex(brandOnSidebar),
  };
}

export function getReadableTextColor(backgroundColor: string | null | undefined): string {
  const background = parseHexColor(backgroundColor) ?? WHITE;
  return getContrastRatio(WHITE, background) >= getContrastRatio(DARK_TEXT, background)
    ? '#FFFFFF'
    : '#000000';
}

export function getBrandThemeStyle(
  primaryColor: string | null | undefined,
  sidebarColor: string | null | undefined
): BrandThemeStyle {
  const palette = getBrandPalette(primaryColor, sidebarColor);

  return {
    '--kp-brand-rgb': toRgbTriplet(parseHexColor(palette.primary)!),
    '--kp-brand-dark-rgb': toRgbTriplet(parseHexColor(palette.primaryDark)!),
    '--kp-sidebar-rgb': toRgbTriplet(parseHexColor(palette.sidebar)!),
    '--kp-brand-on-sidebar-rgb': toRgbTriplet(parseHexColor(palette.brandOnSidebar)!),
  };
}

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Não foi possível ler o arquivo selecionado.'));
      }
    };
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('O arquivo selecionado não contém uma imagem válida.'));
    image.src = dataUrl;
  });
}

function getDominantColor(image: HTMLImageElement): string {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const context = canvas.getContext('2d', { willReadFrequently: true });

  if (!context) {
    throw new Error('Não foi possível analisar as cores da imagem.');
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const buckets = new Map<string, { red: number; green: number; blue: number; count: number }>();

  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const alpha = pixels[index + 3];
    const maximum = Math.max(red, green, blue);
    const minimum = Math.min(red, green, blue);
    const saturation = maximum === 0 ? 0 : (maximum - minimum) / maximum;

    if (alpha < 128 || saturation < 0.22 || maximum < 40 || maximum > 245) continue;

    const key = `${Math.floor(red / 32)}-${Math.floor(green / 32)}-${Math.floor(blue / 32)}`;
    const bucket = buckets.get(key) ?? { red: 0, green: 0, blue: 0, count: 0 };
    bucket.red += red;
    bucket.green += green;
    bucket.blue += blue;
    bucket.count += 1;
    buckets.set(key, bucket);
  }

  const dominant = [...buckets.values()].sort((first, second) => second.count - first.count)[0];
  if (!dominant) return DEFAULT_BRAND_COLOR;

  return `#${[dominant.red, dominant.green, dominant.blue]
    .map((channel) => Math.round(channel / dominant.count).toString(16).padStart(2, '0'))
    .join('')}`;
}

export async function inspectLogoFile(file: File): Promise<{ dataUrl: string; color: string }> {
  const supportedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!supportedTypes.includes(file.type)) {
    throw new Error('Use uma imagem PNG, JPEG ou WebP.');
  }
  if (file.size === 0 || file.size > 512 * 1024) {
    throw new Error('A imagem deve ter no máximo 512 KB.');
  }

  const dataUrl = await readDataUrl(file);
  const image = await loadImage(dataUrl);
  if (image.naturalWidth > 4096 || image.naturalHeight > 4096) {
    throw new Error('As dimensões máximas da logo são 4096 × 4096 pixels.');
  }

  return { dataUrl, color: getDominantColor(image) };
}
