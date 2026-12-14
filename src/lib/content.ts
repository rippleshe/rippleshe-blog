import type { CollectionEntry } from 'astro:content';

export type GardenEntry = CollectionEntry<'garden'>;

const POETRY_KINDS = new Set(['诗', '现代诗', '七言诗', '五言诗', '词', '偶句', '赠句', '散文诗']);
const ESSAY_KINDS = new Set(['散文', '随笔', '游记', '短文', '小札', '小札四则', '摘记']);
const LETTER_FICTION_KINDS = new Set(['书信', '信', '小说片段', '小说片段 · 编者拟题']);

export function titleOf(entry: GardenEntry) {
  if (entry.data.title) return entry.data.title;
  return entry.id.split('/').at(-1)?.replace(/\.mdx?$/, '').replaceAll('-', ' ') ?? entry.id;
}

export function gardenUrl(entry: GardenEntry) {
  return `/garden/${entry.id.replace(/\.mdx?$/, '')}/`;
}

export function formatDate(date: Date, dateDisplay?: string) {
  if (dateDisplay) return dateDisplay;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(date)
    .replaceAll('/', '.');
}

export function gardenCategoryOf(kind: string): 'poetry' | 'essay' | 'letter' {
  if (POETRY_KINDS.has(kind)) return 'poetry';
  if (LETTER_FICTION_KINDS.has(kind)) return 'letter';
  if (ESSAY_KINDS.has(kind)) return 'essay';
  return 'essay';
}

export function excerptOf(entry: GardenEntry, maxLength = 88) {
  const plain = String(entry.body ?? '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength).trim()}…`;
}

export function poemStanzaPreview(entry: GardenEntry, maxLines = 2) {
  const lines = String(entry.body ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('---') && !line.startsWith('>'));
  return lines.slice(0, maxLines).join(' / ');
}
