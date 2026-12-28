import { Belt } from '@prisma/client';
import { prisma } from '../../utils/prisma';
import { parseCsv } from '../../utils/csv';
import { isValidBrazilianPhone, isValidCpf } from '../../utils/validation';

export const IMPORT_HEADERS = [
  'Nome',
  'Apelido',
  'CPF',
  'Nascimento',
  'Telefone',
  'Email',
  'Faixa',
  'Grau',
  'Turma',
  'Matricula',
  'Responsavel',
  'TelefoneResponsavel',
  'Observacoes',
];

const BELT_LABELS: Record<string, Belt> = {
  branca: 'WHITE',
  white: 'WHITE',
  cinza: 'GREY',
  grey: 'GREY',
  gray: 'GREY',
  amarela: 'YELLOW',
  yellow: 'YELLOW',
  laranja: 'ORANGE',
  orange: 'ORANGE',
  verde: 'GREEN',
  green: 'GREEN',
  azul: 'BLUE',
  blue: 'BLUE',
  roxa: 'PURPLE',
  roxo: 'PURPLE',
  purple: 'PURPLE',
  marrom: 'BROWN',
  brown: 'BROWN',
  preta: 'BLACK',
  preto: 'BLACK',
  black: 'BLACK',
};

const HEADER_ALIASES: Record<string, string> = {
  nome: 'nome',
  nomecompleto: 'nome',
  atleta: 'nome',
  apelido: 'apelido',
  cpf: 'cpf',
  nascimento: 'nascimento',
  datadenascimento: 'nascimento',
  telefone: 'telefone',
  whatsapp: 'telefone',
  celular: 'telefone',
  email: 'email',
  faixa: 'faixa',
  grau: 'grau',
  graus: 'grau',
  turma: 'turma',
  matricula: 'matricula',
  datadematricula: 'matricula',
  responsavel: 'responsavel',
  nomedoresponsavel: 'responsavel',
  telefoneresponsavel: 'telefoneresponsavel',
  telefonedoresponsavel: 'telefoneresponsavel',
  observacoes: 'observacoes',
  observacao: 'observacoes',
  notas: 'observacoes',
};

function normalizeHeader(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function parseDateFlexible(value: string): string | null | 'invalid' {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (iso) {
    const [, y, m, d] = iso;
    const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    if (date.getUTCMonth() !== Number(m) - 1 || date.getUTCDate() !== Number(d)) return 'invalid';
    return `${y}-${m}-${d}`;
  }

  const br = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(trimmed);
  if (br) {
    const [, d, m, y] = br;
    const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    if (date.getUTCMonth() !== Number(m) - 1 || date.getUTCDate() !== Number(d)) return 'invalid';
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  return 'invalid';
}

export interface ImportRowResult {
  line: number;
  fullName: string;
  nickname: string | null;
  cpf: string | null;
  birthDate: string | null;
  phone: string | null;
  email: string | null;
  belt: Belt;
  stripes: number;
  classGroupName: string | null;
  classGroupId: string | null;
  enrollmentDate: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  notes: string | null;
  errors: string[];
  duplicate: boolean;
  duplicateReason: string | null;
  status: 'valid' | 'invalid' | 'duplicate';
}

export interface ImportPreview {
  rows: ImportRowResult[];
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
}

export async function parseImportCsv(tenantId: string, csv: string): Promise<ImportPreview> {
  const matrix = parseCsv(csv);
  if (matrix.length === 0) {
    return { rows: [], totalRows: 0, validCount: 0, invalidCount: 0, duplicateCount: 0 };
  }

  const firstRowNormalized = matrix[0].map((cell) => normalizeHeader(cell));
  const hasHeader = firstRowNormalized.some((cell) => cell === 'nome');
  const columnIndex: Record<string, number> = {};

  if (hasHeader) {
    firstRowNormalized.forEach((cell, index) => {
      const key = HEADER_ALIASES[cell];
      if (key && columnIndex[key] === undefined) columnIndex[key] = index;
    });
  } else {
    IMPORT_HEADERS.forEach((header, index) => {
      columnIndex[normalizeHeader(header)] = index;
    });
  }

  const dataRows = hasHeader ? matrix.slice(1) : matrix;
  const classes = await prisma.classGroup.findMany({
    where: { tenantId, deletedAt: null },
    select: { id: true, name: true },
  });
  const classByName = new Map(classes.map((c) => [c.name.trim().toLowerCase(), c]));

  const existingCpfRows = await prisma.athlete.findMany({
    where: { tenantId, deletedAt: null, cpf: { not: null } },
    select: { cpf: true },
  });
  const existingCpfs = new Set(existingCpfRows.map((a) => a.cpf as string));
  const seenCpfs = new Set<string>();

  const rows: ImportRowResult[] = [];

  dataRows.forEach((cells, index) => {
    const line = index + (hasHeader ? 2 : 1);
    const get = (key: string): string => {
      const col = columnIndex[key];
      if (col === undefined) return '';
      return (cells[col] ?? '').trim();
    };

    const errors: string[] = [];
    const fullName = get('nome');
    if (fullName.length < 2) errors.push('Nome completo é obrigatório');

    const rawCpf = get('cpf');
    const cpfDigits = rawCpf.replace(/\D/g, '');
    if (rawCpf && !isValidCpf(rawCpf)) errors.push('CPF inválido');

    const rawPhone = get('telefone');
    if (rawPhone && !isValidBrazilianPhone(rawPhone)) errors.push('Telefone inválido');

    const rawGuardianPhone = get('telefoneresponsavel');
    if (rawGuardianPhone && !isValidBrazilianPhone(rawGuardianPhone)) {
      errors.push('Telefone do responsável inválido');
    }

    const email = get('email').toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('E-mail inválido');

    const birthDate = parseDateFlexible(get('nascimento'));
    if (birthDate === 'invalid') errors.push('Data de nascimento inválida');

    const enrollmentDate = parseDateFlexible(get('matricula'));
    if (enrollmentDate === 'invalid') errors.push('Data de matrícula inválida');

    const rawBelt = get('faixa');
    let belt: Belt = 'WHITE';
    if (rawBelt) {
      const parsedBelt = BELT_LABELS[normalizeHeader(rawBelt)];
      if (!parsedBelt) {
        errors.push('Faixa não reconhecida (use Branca, Cinza, Amarela, Laranja, Verde, Azul, Roxa, Marrom ou Preta)');
      } else {
        belt = parsedBelt;
      }
    }

    const rawStripes = get('grau');
    let stripes = 0;
    if (rawStripes) {
      const parsed = Number(rawStripes);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 4) {
        errors.push('Grau deve ser um número de 0 a 4');
      } else {
        stripes = parsed;
      }
    }

    const classGroupName = get('turma') || null;
    const classGroup = classGroupName ? classByName.get(classGroupName.toLowerCase()) : undefined;
    if (classGroupName && !classGroup) {
      errors.push(`Turma "${classGroupName}" não encontrada nesta unidade`);
    }

    let duplicate = false;
    let duplicateReason: string | null = null;
    if (cpfDigits) {
      if (existingCpfs.has(cpfDigits)) {
        duplicate = true;
        duplicateReason = 'Já existe um atleta com este CPF nesta unidade';
      } else if (seenCpfs.has(cpfDigits)) {
        duplicate = true;
        duplicateReason = 'CPF repetido na planilha';
      }
      seenCpfs.add(cpfDigits);
    }

    const status: ImportRowResult['status'] =
      errors.length > 0 ? 'invalid' : duplicate ? 'duplicate' : 'valid';

    rows.push({
      line,
      fullName,
      nickname: get('apelido') || null,
      cpf: cpfDigits || null,
      birthDate: birthDate === 'invalid' ? null : birthDate,
      phone: rawPhone || null,
      email: email || null,
      belt,
      stripes,
      classGroupName,
      classGroupId: classGroup?.id ?? null,
      enrollmentDate: enrollmentDate === 'invalid' ? null : enrollmentDate,
      guardianName: get('responsavel') || null,
      guardianPhone: rawGuardianPhone || null,
      notes: get('observacoes') || null,
      errors,
      duplicate,
      duplicateReason,
      status,
    });
  });

  return {
    rows,
    totalRows: rows.length,
    validCount: rows.filter((r) => r.status === 'valid').length,
    invalidCount: rows.filter((r) => r.status === 'invalid').length,
    duplicateCount: rows.filter((r) => r.status === 'duplicate').length,
  };
}

export function buildImportTemplate(): string {
  const example = [
    'Lucas Andrade Silva',
    'Lucão',
    '000.000.000-00',
    '1995-04-12',
    '(85) 99999-9999',
    'lucas@email.com',
    'Branca',
    '0',
    'Fundamentos',
    '2026-01-15',
    'Maria Silva',
    '(85) 98888-8888',
    'Observações gerais',
  ];
  return `\uFEFF${IMPORT_HEADERS.join(';')}\r\n${example.join(';')}\r\n`;
}
