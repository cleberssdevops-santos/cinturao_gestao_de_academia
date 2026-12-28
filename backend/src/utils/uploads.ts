import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const DOCUMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

export interface SavedUpload {
  fileName: string;
  filePath: string;
  mimeType: string;
  size: number;
  url: string;
}

export type SaveUploadResult = { ok: true; file: SavedUpload } | { ok: false; error: string };

export function ensureUploadDir(subdir: string): string {
  const dir = path.join(UPLOADS_ROOT, subdir);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function parseDataUrl(dataUrl: string): { mimeType: string; buffer: Buffer } | null {
  const match = /^data:([a-z0-9.+/-]+);base64,([\s\S]+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  return { mimeType: match[1].toLowerCase(), buffer: Buffer.from(match[2], 'base64') };
}

export function saveDataUrl(
  dataUrl: string,
  subdir: string,
  allowedMimes: string[]
): SaveUploadResult {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    return { ok: false, error: 'Arquivo inválido. Envie o conteúdo em base64 (data URL).' };
  }
  if (!allowedMimes.includes(parsed.mimeType)) {
    return { ok: false, error: 'Tipo de arquivo não permitido.' };
  }
  if (parsed.buffer.length === 0) {
    return { ok: false, error: 'Arquivo vazio.' };
  }
  if (parsed.buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'O arquivo deve ter no máximo 5 MB.' };
  }

  const extension = MIME_EXTENSIONS[parsed.mimeType] ?? 'bin';
  const fileName = `${randomUUID()}.${extension}`;
  const dir = ensureUploadDir(subdir);
  fs.writeFileSync(path.join(dir, fileName), parsed.buffer);

  return {
    ok: true,
    file: {
      fileName,
      filePath: `${subdir}/${fileName}`,
      mimeType: parsed.mimeType,
      size: parsed.buffer.length,
      url: `/uploads/${subdir}/${fileName}`,
    },
  };
}

export function deleteUpload(relativePath: string | null | undefined): void {
  if (!relativePath) return;
  const normalized = relativePath.replace(/\\/g, '/');
  if (normalized.includes('..')) return;
  const absolute = path.resolve(UPLOADS_ROOT, normalized);
  if (!absolute.startsWith(UPLOADS_ROOT)) return;
  try {
    if (fs.existsSync(absolute)) fs.unlinkSync(absolute);
  } catch {
    // arquivo já removido ou inacessível — nada a fazer
  }
}

/**
 * Remove um arquivo salvo a partir da URL pública (/uploads/...).
 */
export function deleteUploadByUrl(url: string | null | undefined): void {
  if (!url || !url.startsWith('/uploads/')) return;
  deleteUpload(url.slice('/uploads/'.length));
}
