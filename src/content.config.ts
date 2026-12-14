import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

export const GARDEN_KINDS = [
  '散文',
  '现代诗',
  '诗',
  '七言诗',
  '五言诗',
  '词',
  '偶句',
  '游记',
  '散文诗',
  '小说片段',
  '小说片段 · 编者拟题',
  '小札',
  '小札四则',
  '随笔',
  '短文',
  '书信',
  '信',
  '赠句',
  '摘记',
] as const;

export const GARDEN_LAYOUTS = [
  'prose',
  'freeverse',
  'classical',
  'ci',
  'lyrical',
  'poemflow',
  'fragment',
  'notes',
  'letter',
  'dedication',
] as const;

const garden = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/garden' }),
  schema: z.object({
    title: z.string().optional(),
    date: z.coerce.date(),
    dateDisplay: z.string().optional(),
    updated: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    kind: z.enum(GARDEN_KINDS).default('小札'),
    layout: z.enum(GARDEN_LAYOUTS).default('prose'),
    lang: z.enum(['zh', 'en']).default('zh'),
    publish: z.boolean().default(true),
    featured: z.boolean().default(false),
    description: z.string().optional(),
    epigraph: z.string().optional(),
    editorialNote: z.string().optional(),
    collection: z.string().optional(),
    kb_id: z.string().optional(),
    source: z.string().optional(),
  }),
});

export const collections = { garden };
