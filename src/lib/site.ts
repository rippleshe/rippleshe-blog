import { z } from 'astro/zod';
import rawSite from '../data/site.json';

const navItemSchema = z.object({
  href: z.string(),
  label: z.string(),
  external: z.boolean().optional(),
});

const siteSchema = z.object({
  brand: z.object({
    name: z.string(),
    subtitle: z.string(),
    domain: z.string(),
    since: z.number(),
    author: z.string(),
    surnameNote: z.string(),
    description: z.string(),
  }),
  preface: z.object({
    heading: z.string(),
    paragraphs: z.array(z.string()),
    epigraph: z.string(),
  }),
  nav: z.array(navItemSchema),
  github: z.object({
    username: z.string(),
    excludeRepos: z.array(z.string()).default([]),
    hideTopic: z.string().default('rippleshe-hide'),
    featureTopics: z.array(z.string()).default(['featured', 'showcase']),
  }),
  about: z.object({
    intro: z.string(),
    bio: z.array(z.string()),
    now: z.array(z.object({ title: z.string(), note: z.string() })),
    uses: z.array(z.object({ group: z.string(), items: z.array(z.string()) })),
    resume: z.object({
      location: z.string(),
      focus: z.string(),
      educationAndPractice: z.string(),
    }),
  }),
  footer: z.object({
    note: z.string(),
    links: z.array(navItemSchema),
  }),
});

export type SiteConfig = z.infer<typeof siteSchema>;
export const site: SiteConfig = siteSchema.parse(rawSite);
