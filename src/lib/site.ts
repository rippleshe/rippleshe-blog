import { z } from 'astro/zod';
import rawSite from '../data/site.json';

const navItemSchema = z.object({
  href: z.string(),
  label: z.string(),
  external: z.boolean().optional(),
});

const quoteSchema = z.object({
  text: z.string(),
  source: z.string(),
  href: z.string(),
});

const siteSchema = z.object({
  brand: z.object({
    name: z.string(),
    seal: z.string(),
    subtitle: z.string(),
    domain: z.string(),
    since: z.number(),
    author: z.string(),
    description: z.string(),
  }),
  home: z.object({
    heading: z.string(),
    paragraphs: z.array(z.string()),
    githubNote: z.string(),
    quotes: z.array(quoteSchema).default([]),
  }),
  anthology: z.object({
    title: z.string(),
    pdfUrl: z.string(),
    note: z.string(),
  }),
  chat: z.object({
    title: z.string(),
    lead: z.string(),
    note: z.string(),
  }),
  nav: z.array(navItemSchema),
  github: z.object({
    username: z.string(),
    excludeRepos: z.array(z.string()).default([]),
    hideTopic: z.string().default('rippleshe-hide'),
    featureTopics: z.array(z.string()).default(['featured', 'showcase']),
  }),
  footer: z.object({
    note: z.string(),
    links: z.array(navItemSchema),
  }),
});

export type SiteConfig = z.infer<typeof siteSchema>;
export const site: SiteConfig = siteSchema.parse(rawSite);
