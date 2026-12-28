import type { AthleteStatus, Belt, Role } from '@/types';

export const BELT_CONFIG: Record<
  Belt,
  { label: string; bg: string; border: string; text: string; bar: string; tip: string }
> = {
  WHITE: {
    label: 'Branca',
    bg: 'bg-white',
    border: 'border-slate-300',
    text: 'text-slate-800',
    bar: '#FFFFFF',
    tip: '#111111',
  },
  GREY: {
    label: 'Cinza',
    bg: 'bg-slate-200',
    border: 'border-slate-400',
    text: 'text-slate-800',
    bar: '#94A3B8',
    tip: '#111111',
  },
  YELLOW: {
    label: 'Amarela',
    bg: 'bg-yellow-100',
    border: 'border-yellow-400',
    text: 'text-yellow-900',
    bar: '#EAB308',
    tip: '#111111',
  },
  ORANGE: {
    label: 'Laranja',
    bg: 'bg-orange-100',
    border: 'border-orange-400',
    text: 'text-orange-900',
    bar: '#F97316',
    tip: '#111111',
  },
  GREEN: {
    label: 'Verde',
    bg: 'bg-emerald-100',
    border: 'border-emerald-500',
    text: 'text-emerald-900',
    bar: '#10B981',
    tip: '#111111',
  },
  BLUE: {
    label: 'Azul',
    bg: 'bg-blue-50',
    border: 'border-blue-300',
    text: 'text-blue-900',
    bar: '#2563EB',
    tip: '#111111',
  },
  PURPLE: {
    label: 'Roxa',
    bg: 'bg-purple-50',
    border: 'border-purple-300',
    text: 'text-purple-900',
    bar: '#7C3AED',
    tip: '#111111',
  },
  BROWN: {
    label: 'Marrom',
    bg: 'bg-amber-100',
    border: 'border-amber-700/40',
    text: 'text-amber-950',
    bar: '#78350F',
    tip: '#111111',
  },
  BLACK: {
    label: 'Preta',
    bg: 'bg-neutral-900',
    border: 'border-neutral-800',
    text: 'text-white',
    bar: '#0A0A0A',
    tip: '#E63917',
  },
};

export const BELT_ORDER: Belt[] = [
  'WHITE',
  'GREY',
  'YELLOW',
  'ORANGE',
  'GREEN',
  'BLUE',
  'PURPLE',
  'BROWN',
  'BLACK',
];

export const STATUS_CONFIG: Record<
  AthleteStatus,
  { label: string; className: string; dot: string }
> = {
  ACTIVE: {
    label: 'Ativo',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  FROZEN: {
    label: 'Trancado',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  INACTIVE: {
    label: 'Inativo',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  },
};

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  TENANT_ADMIN: 'Admin da Unidade',
  MANAGER: 'Gerente / Professor',
  USER: 'Operacional',
};

export const WEIGHT_CATEGORIES = [
  'Galo',
  'Pluma',
  'Pena',
  'Leve',
  'Médio',
  'Meio-Pesado',
  'Pesado',
  'Super-Pesado',
  'Pesadíssimo',
];

export function formatDateBR(dateStr: string | null): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

export function formatDateInput(dateStr: string | null): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function formatCpf(cpf: string | null): string {
  if (!cpf) return '—';
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) return cpf;
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}
